import asyncio
import logging
import itertools
from datetime import datetime, timezone
from typing import Dict, List, Any, Optional

from sqlalchemy.ext.asyncio import AsyncSession
from app.database.session import AsyncSessionLocal
from app.database.models import OptimizationJob
from app.database.schemas import BacktestRequest, BacktestResponse
from app.core.backtest_engine import BacktestEngine
from app.core.monte_carlo import run_monte_carlo

logger = logging.getLogger(__name__)

# Global dictionary tracking active optimization tasks
active_optimization_tasks: Dict[str, asyncio.Task] = {}


class OptimizationEngine:
    def __init__(self, backtest_engine: BacktestEngine) -> None:
        self.backtest_engine = backtest_engine

    async def run_optimization_job(
        self,
        job_id: str,
        user_id: int,
        req: BacktestRequest,
        param_grid: Dict[str, List[Any]]
    ) -> None:
        """
        Background worker that processes a parameter grid search.
        Constructs all combinations, runs backtests, ranks results, and saves the job state.
        """
        active_optimization_tasks[job_id] = asyncio.current_task()
        logger.info(f"[Optimizer] Starting optimization job {job_id} for user {user_id}...")

        # 1. Update status to RUNNING
        async with AsyncSessionLocal() as db:
            job = await db.get(OptimizationJob, job_id)
            if job:
                job.status = "RUNNING"
                job.progress = 0.0
                await db.commit()

        try:
            # Generate all parameter combinations
            keys = list(param_grid.keys())
            values = list(param_grid.values())
            combinations = [dict(zip(keys, combo)) for combo in itertools.product(*values)]
            total_combos = len(combinations)

            if total_combos == 0:
                raise ValueError("Parameter grid generated 0 combinations.")

            logger.info(f"[Optimizer] Total combinations to evaluate: {total_combos}")

            results = []
            best_pnl = -999999999.0
            best_config = {}
            best_metrics = {}

            for idx, combo in enumerate(combinations):
                # Check for cancellation
                if asyncio.current_task().cancelled():
                    raise asyncio.CancelledError()

                logger.info(f"[Optimizer] [{job_id}] Running combo {idx+1}/{total_combos}: {combo}")

                # Copy and override request config
                combo_req_dict = req.model_dump()
                for key, val in combo.items():
                    combo_req_dict[key] = val

                combo_req = BacktestRequest.model_validate(combo_req_dict)

                # Run backtest (use run_in_executor to avoid blocking the async loop)
                loop = asyncio.get_running_loop()
                backtest_result: BacktestResponse = await loop.run_in_executor(
                    None, self.backtest_engine.run, combo_req
                )

                # Store result metrics
                net_pnl = backtest_result.net_pnl_usd
                win_rate = backtest_result.win_rate
                max_dd = backtest_result.max_drawdown_usd
                sharpe = backtest_result.sharpe_ratio
                pf = backtest_result.profit_factor
                total_trades = backtest_result.total_trades

                # Compute Monte Carlo for this combo dynamically if there are trades
                mc_metrics = {}
                if backtest_result.trades:
                    trades_dict = [t.model_dump() if hasattr(t, "model_dump") else t for t in backtest_result.trades]
                    mc_metrics = run_monte_carlo(trades_dict, backtest_result.account_size, runs=200)

                combo_result = {
                    "parameters": combo,
                    "metrics": {
                        "net_pnl_usd": round(net_pnl, 2),
                        "win_rate": round(win_rate, 2),
                        "max_drawdown_usd": round(max_dd, 2),
                        "sharpe_ratio": round(sharpe, 2),
                        "profit_factor": round(pf, 2),
                        "total_trades": total_trades,
                    },
                    "monte_carlo": mc_metrics
                }
                results.append(combo_result)

                # Track best configuration
                if net_pnl > best_pnl:
                    best_pnl = net_pnl
                    best_config = combo
                    best_metrics = combo_result["metrics"]

                # 2. Update progress in database
                progress = (idx + 1) / total_combos
                async with AsyncSessionLocal() as db:
                    job = await db.get(OptimizationJob, job_id)
                    if job:
                        job.progress = round(progress, 4)
                        job.results_json = results
                        job.best_config = best_config
                        job.best_metrics = best_metrics
                        await db.commit()

            # 3. Mark job as COMPLETED
            async with AsyncSessionLocal() as db:
                job = await db.get(OptimizationJob, job_id)
                if job:
                    job.status = "COMPLETED"
                    job.progress = 1.0
                    job.results_json = results
                    job.best_config = best_config
                    job.best_metrics = best_metrics
                    job.completed_at = datetime.utcnow()
                    await db.commit()

            logger.info(f"[Optimizer] Finished job {job_id}. Best PnL: ${best_pnl:.2f}")

        except asyncio.CancelledError:
            logger.info(f"[Optimizer] Job {job_id} was aborted/cancelled.")
            async with AsyncSessionLocal() as db:
                job = await db.get(OptimizationJob, job_id)
                if job:
                    job.status = "ABORTED"
                    job.completed_at = datetime.utcnow()
                    await db.commit()
        except Exception as e:
            logger.exception(f"[Optimizer] Job {job_id} failed: {e}")
            async with AsyncSessionLocal() as db:
                job = await db.get(OptimizationJob, job_id)
                if job:
                    job.status = "FAILED"
                    job.error_message = str(e)
                    job.completed_at = datetime.utcnow()
                    await db.commit()
        finally:
            active_optimization_tasks.pop(job_id, None)
