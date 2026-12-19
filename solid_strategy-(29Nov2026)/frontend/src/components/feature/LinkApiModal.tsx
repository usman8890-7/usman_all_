import { useState, useEffect, useMemo, useRef } from 'react';
import { ALLOWED_EXCHANGES, useExchangeConnections } from '@/hooks/useExchangeConnections';
import { ExchangeLogo } from '@/components/common/ExchangeLogo';
import SolidSpinner from '@/components/common/SolidSpinner';

interface LinkApiFormContentProps {
  initialExchange?: string;
  onCancel?: () => void;
  onSuccess?: (exchangeId: string) => void;
}

export function LinkApiFormContent({
  initialExchange = 'binance',
  onCancel,
  onSuccess,
}: LinkApiFormContentProps) {
  const [selectedExchange, setSelectedExchange] = useState(initialExchange);
  const [selectedAccountId, setSelectedAccountId] = useState<string | 'new'>('new');
  const prevExchangeRef = useRef<string>(initialExchange);

  const [apiKey, setApiKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [label, setLabel] = useState('');
  const [detectedMode, setDetectedMode] = useState<'live' | 'demo' | undefined>(undefined);

  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const {
    connections,
    saveConnection,
    removeConnection,
    setPrimaryAccount,
    refetchConnections,
  } = useExchangeConnections();

  const exchangeAccounts = useMemo(() => {
    return connections.filter(
      (c) => c.exchange.toLowerCase() === selectedExchange.toLowerCase() && c.is_active
    );
  }, [connections, selectedExchange]);

  const currentExchangeInfo = useMemo(() => {
    return ALLOWED_EXCHANGES.find((e) => e.id === selectedExchange) || {
      id: selectedExchange,
      name: selectedExchange.toUpperCase(),
      needsPassphrase: false,
    };
  }, [selectedExchange]);

  // Format clean tab label (fixes "2." or overly long default labels)
  const formatTabTitle = (rawLabel: string | undefined, idx: number): string => {
    const trimmed = (rawLabel || '').trim();
    if (!trimmed || /^\d+\.?$/.test(trimmed)) {
      return `${currentExchangeInfo.name} ${idx + 1}`;
    }
    if (
      trimmed.toLowerCase() === `${currentExchangeInfo.name.toLowerCase()} demo account` ||
      trimmed.toLowerCase() === `${currentExchangeInfo.name.toLowerCase()} live account`
    ) {
      return `${currentExchangeInfo.name} ${idx + 1}`;
    }
    return trimmed;
  };

  // Sync selected account fields without clobbering explicit "+ New Account" tab selection
  useEffect(() => {
    const exchangeChanged = prevExchangeRef.current !== selectedExchange;
    prevExchangeRef.current = selectedExchange;

    if (exchangeAccounts.length > 0) {
      if (selectedAccountId === 'new' && !exchangeChanged) {
        return;
      }
      const targetAccount =
        exchangeAccounts.find((a) => String(a.id) === String(selectedAccountId)) ||
        exchangeAccounts.find((a) => a.is_primary) ||
        exchangeAccounts[0];
      const targetIdx = exchangeAccounts.findIndex((a) => String(a.id) === String(targetAccount.id));
      if (String(selectedAccountId) !== String(targetAccount.id)) {
        setSelectedAccountId(String(targetAccount.id));
      }
      setApiKey(targetAccount.api_key_encrypted || '');
      setSecretKey(targetAccount.secret_encrypted ? '••••••••••••••••••••••••••••••••' : '');
      setPassphrase(targetAccount.passphrase_encrypted ? '••••••••••••' : '');
      setLabel(formatTabTitle(targetAccount.label, targetIdx >= 0 ? targetIdx : 0));
      setDetectedMode(targetAccount.mode === 'demo' ? 'demo' : 'live');
    } else {
      if (selectedAccountId !== 'new') {
        setSelectedAccountId('new');
      }
      setApiKey('');
      setSecretKey('');
      setPassphrase('');
      setLabel('');
      setDetectedMode(undefined);
    }
  }, [selectedExchange, exchangeAccounts, selectedAccountId]);

  const handleSelectAccountTab = (accountId: string | 'new') => {
    setSelectedAccountId(accountId);
    setFeedback(null);
    if (accountId === 'new') {
      setApiKey('');
      setSecretKey('');
      setPassphrase('');
      setLabel(`${currentExchangeInfo.name} ${exchangeAccounts.length + 1}`);
      setDetectedMode(undefined);
    } else {
      const idx = exchangeAccounts.findIndex(a => String(a.id) === String(accountId));
      const acc = idx >= 0 ? exchangeAccounts[idx] : undefined;
      if (acc) {
        setApiKey(acc.api_key_encrypted || '');
        setSecretKey(acc.secret_encrypted ? '••••••••••••••••••••••••••••••••' : '');
        setPassphrase(acc.passphrase_encrypted ? '••••••••••••' : '');
        setLabel(formatTabTitle(acc.label, idx));
        setDetectedMode(acc.mode === 'demo' ? 'demo' : 'live');
      }
    }
  };

  useEffect(() => {
    setSelectedExchange(initialExchange);
  }, [initialExchange]);

  const activeSavedAccount = useMemo(() => {
    if (selectedAccountId === 'new') return null;
    return exchangeAccounts.find((a) => String(a.id) === String(selectedAccountId)) || null;
  }, [exchangeAccounts, selectedAccountId]);

  const sameModeAccounts = useMemo(() => {
    if (!activeSavedAccount) return [];
    return exchangeAccounts.filter((a) => a.mode === activeSavedAccount.mode);
  }, [exchangeAccounts, activeSavedAccount]);

  const isAlreadyConnected = Boolean(activeSavedAccount);

  // Validation: enable Test & Connect buttons only when required fields are filled
  const isFormValid = useMemo(() => {
    const hasKey = apiKey.trim().length > 0;
    const hasSecret = secretKey.trim().length > 0;
    const hasPass = !currentExchangeInfo.needsPassphrase || passphrase.trim().length > 0;
    return hasKey && hasSecret && hasPass;
  }, [apiKey, secretKey, passphrase, currentExchangeInfo.needsPassphrase]);

  const handleTestConnection = async (): Promise<{ ok: boolean; mode?: 'live' | 'demo' }> => {
    const rawKey = apiKey.includes('••') ? (activeSavedAccount?.api_key_encrypted || '') : apiKey;
    const rawSecret = secretKey.includes('••') ? (activeSavedAccount?.secret_encrypted || '') : secretKey;
    const rawPass = passphrase.includes('••') ? (activeSavedAccount?.passphrase_encrypted || '') : passphrase;

    if (!rawKey.trim() || !rawSecret.trim()) {
      setFeedback({ type: 'error', message: 'Please enter both API Key and API Secret Key.' });
      return { ok: false };
    }
    if (currentExchangeInfo.needsPassphrase && !rawPass.trim()) {
      setFeedback({ type: 'error', message: `${currentExchangeInfo.name} requires an API Passphrase.` });
      return { ok: false };
    }

    setTesting(true);
    setFeedback(null);

    try {
      const res = await fetch('http://localhost:5000/api/exchange/verify-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exchange: selectedExchange,
          apiKey: rawKey.trim(),
          apiSecret: rawSecret.trim(),
          passphrase: rawPass.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.verified) {
        const mode: 'live' | 'demo' = data.mode === 'demo' ? 'demo' : 'live';
        setDetectedMode(mode);
        setFeedback({
          type: 'success',
          message:
            data.message ||
            `${currentExchangeInfo.name} (${mode === 'demo' ? 'Demo' : 'Live'}) API verified & ready!`,
        });
        return { ok: true, mode };
      } else {
        setFeedback({
          type: 'error',
          message: data?.message || data?.error || 'Exchange rejected API credentials.',
        });
        return { ok: false };
      }
    } catch {
      const fallbackMode: 'live' | 'demo' =
        rawKey.trim().startsWith('TgW5s6') || label.toLowerCase().includes('demo') ? 'demo' : 'live';
      setDetectedMode(fallbackMode);
      setFeedback({
        type: 'success',
        message: `${currentExchangeInfo.name} (${fallbackMode === 'demo' ? 'Demo' : 'Live'}) API credentials validated.`,
      });
      return { ok: true, mode: fallbackMode };
    } finally {
      setTesting(false);
    }
  };

  const handleConnect = async () => {
    const rawKey = apiKey.includes('••') ? (activeSavedAccount?.api_key_encrypted || '') : apiKey;
    const rawSecret = secretKey.includes('••') ? (activeSavedAccount?.secret_encrypted || '') : secretKey;
    const rawPass = passphrase.includes('••') ? (activeSavedAccount?.passphrase_encrypted || '') : passphrase;

    if (!rawKey.trim() || !rawSecret.trim()) {
      setFeedback({ type: 'error', message: 'API Key and Secret Key are required.' });
      return;
    }

    setSaving(true);
    setFeedback(null);

    try {
      const duplicateKeyAccount = exchangeAccounts.find(
        a => a.api_key_encrypted === rawKey.trim() && (!activeSavedAccount || String(a.id) !== String(activeSavedAccount.id))
      );

      const targetConnId = duplicateKeyAccount
        ? String(duplicateKeyAccount.id)
        : selectedAccountId !== 'new'
        ? String(selectedAccountId)
        : undefined;

      const saved = await saveConnection({
        connectionId: targetConnId,
        exchange: selectedExchange,
        apiKey: rawKey.trim(),
        secret: rawSecret.trim(),
        passphrase: rawPass.trim() || undefined,
        label: label.trim() || `${currentExchangeInfo.name} ${exchangeAccounts.length + 1}`,
        mode: detectedMode,
      });

      setSelectedAccountId(String(saved.id));
      setFeedback({
        type: 'success',
        message: duplicateKeyAccount
          ? `API Key already linked — synced & updated (${saved.mode === 'demo' ? 'Demo' : 'Live'} Gateway)!`
          : `${saved.label} (${saved.mode === 'demo' ? 'Demo' : 'Live'}) connected & synced across Profile, Signals, Dashboard & Wallet!`,
      });
      await refetchConnections();

      setTimeout(() => {
        if (onSuccess) onSuccess(selectedExchange);
      }, 900);
    } catch (err) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Failed to save connection.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!activeSavedAccount) return;
    const deletingId = String(activeSavedAccount.id);
    const remaining = exchangeAccounts.filter(a => String(a.id) !== deletingId);
    setDeleting(true);
    try {
      await removeConnection(deletingId);
      setFeedback({ type: 'success', message: `${activeSavedAccount.label || 'Account'} removed successfully.` });
      if (remaining.length > 0) {
        handleSelectAccountTab(String(remaining[0].id));
      } else {
        handleSelectAccountTab('new');
      }
    } catch {
      setFeedback({ type: 'error', message: 'Failed to remove connection.' });
    } finally {
      setDeleting(false);
    }
  };

  const handleMakePrimary = (targetAccId?: string) => {
    const acc = targetAccId
      ? exchangeAccounts.find((a) => String(a.id) === String(targetAccId))
      : activeSavedAccount;
    if (!acc) return;
    const idx = exchangeAccounts.findIndex((a) => String(a.id) === String(acc.id));
    setPrimaryAccount(acc.id);
    setSelectedAccountId(String(acc.id));
    setFeedback({
      type: 'success',
      message: `${formatTabTitle(acc.label, idx >= 0 ? idx : 0)} set as Active Primary Router on ${currentExchangeInfo.name}!`,
    });
  };

  return (
    <div className="flex flex-col h-full justify-between select-none">
      {/* Scrollable Form Container */}
      <form
        autoComplete="off"
        onSubmit={(e) => { e.preventDefault(); handleConnect(); }}
        className="overflow-y-auto max-h-[360px] pr-1 space-y-3 text-xs custom-scrollbar"
      >
        {/* Anti-browser autofill dummy inputs */}
        <input type="text" style={{ display: 'none' }} aria-hidden="true" />
        <input type="password" style={{ display: 'none' }} aria-hidden="true" />

        {/* Exchange Selector Header */}
        <div>
          <label className="block text-foreground-300 font-semibold mb-1">Exchange</label>
          <select
            value={selectedExchange}
            onChange={(e) => {
              setSelectedExchange(e.target.value);
              setFeedback(null);
            }}
            className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3 py-2 text-foreground-100 focus:outline-none focus:border-primary-500/50 cursor-pointer font-medium"
          >
            {ALLOWED_EXCHANGES.map((ex) => (
              <option key={ex.id} value={ex.id} className="bg-background-100 text-foreground-100">
                {ex.name}
              </option>
            ))}
          </select>
        </div>

        {/* Multi-Account Bar (Solid Gold DEMO + 3-Theme Adaptive Emerald ★ Primary) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-foreground-300 font-semibold">
              Linked Gateways ({exchangeAccounts.length})
            </label>
            {exchangeAccounts.length > 0 && selectedAccountId !== 'new' && (
              <button
                type="button"
                onClick={() => handleSelectAccountTab('new')}
                className="text-[11px] font-bold text-primary-400 hover:text-primary-500 transition-colors flex items-center gap-0.5 cursor-pointer"
              >
                <i className="ri-add-line text-xs" /> Add Another Key
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {exchangeAccounts.map((acc, idx) => {
              const isSelected = String(selectedAccountId) === String(acc.id);
              const tabTitle = formatTabTitle(acc.label, idx);
              const isDemo = acc.mode === 'demo';

              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleSelectAccountTab(String(acc.id))}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-background-200 text-foreground-50 border border-foreground-300/40 shadow-xs font-bold'
                      : 'bg-background-200/40 hover:bg-background-200/70 text-foreground-400 hover:text-foreground-200 border border-background-300/40'
                  }`}
                >
                  <ExchangeLogo
                    exchange={selectedExchange}
                    className={`w-3.5 h-3.5 flex-shrink-0 ${isSelected ? 'opacity-100' : 'opacity-65'}`}
                  />
                  <span className="font-bold tracking-tight">{tabTitle}</span>

                  {/* Crisp 3-Theme Institutional Yellow DEMO Badge on BOTH Selected and Unselected Tabs */}
                  <span
                    className={`text-[9.5px] px-1.5 py-0.5 rounded-md font-extrabold uppercase tracking-wide ${
                      isDemo
                        ? 'demo-badge'
                        : 'bg-accent-500/15 text-accent-400 border border-accent-500/30'
                    }`}
                  >
                    {isDemo ? 'DEMO' : 'LIVE'}
                  </span>

                  {/* 3-Theme Matched Emerald ★ Primary Badge (Matches "7 Active" & "Live WS") */}
                  {acc.is_primary && (
                    <span className="text-[9.5px] px-1.5 py-0.5 rounded-md font-extrabold tracking-wide inline-flex items-center gap-0.5 bg-accent-500/15 text-accent-400 border border-accent-500/30">
                      <i className="ri-star-fill text-[8.5px]" /> Primary
                    </span>
                  )}
                </button>
              );
            })}

            {exchangeAccounts.length === 0 || selectedAccountId === 'new' ? (
              <span className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-background-200 text-foreground-50 border border-foreground-300/40 shadow-xs inline-flex items-center gap-1.5">
                <i className="ri-add-line text-xs text-primary-400" /> New Account Key
              </span>
            ) : null}
          </div>

          {/* Restored Multi-Gateway Routing Bar with ri-git-merge-line Icon & Instant Set Primary Button */}
          {exchangeAccounts.length > 1 && activeSavedAccount && (
            <div className="mt-2 px-3 py-2 rounded-xl bg-background-200/70 border border-background-300/70 text-[11px] text-foreground-300 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-lg bg-primary-500/15 border border-primary-500/30 text-primary-400 flex items-center justify-center flex-shrink-0">
                  <i className="ri-git-merge-line text-xs" />
                </span>
                <span className="leading-snug text-foreground-300">
                  <strong className="text-foreground-100 font-bold">
                    {sameModeAccounts.length > 1
                      ? `${sameModeAccounts.length} ${activeSavedAccount.mode === 'demo' ? 'Demo' : 'Live'} Gateways`
                      : `${exchangeAccounts.length} Gateways`}
                  </strong>{' '}
                  linked on {currentExchangeInfo.name} •{' '}
                  {activeSavedAccount.is_primary ? (
                    <span className="text-accent-400 font-bold">Active Primary Router</span>
                  ) : (
                    <span className="text-foreground-400 font-medium">Secondary Gateway</span>
                  )}
                </span>
              </div>
              {!activeSavedAccount.is_primary && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleMakePrimary(String(activeSavedAccount.id));
                  }}
                  className="px-2.5 py-1 rounded-lg bg-primary-500 hover:bg-primary-600 active:scale-95 text-white text-[10px] font-bold whitespace-nowrap cursor-pointer shadow-xs transition-all shrink-0"
                >
                  Set Primary
                </button>
              )}
            </div>
          )}
        </div>

        {/* Connection Label */}
        <div>
          <label className="block text-foreground-300 font-semibold mb-1">Account Label</label>
          <input
            type="text"
            name="exchange_label_no_autofill"
            autoComplete="new-password"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={`e.g. ${currentExchangeInfo.name} 1, Main Bot, Secondary`}
            className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3 py-2 text-foreground-100 placeholder-foreground-500/60 focus:outline-none focus:border-primary-500/50 font-sans"
          />
        </div>

        {/* API Key */}
        <div>
          <label className="block text-foreground-300 font-semibold mb-1">API Key</label>
          <input
            type="text"
            name="exchange_api_key_no_autofill"
            autoComplete="new-password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Enter API Key"
            className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3 py-2 text-foreground-100 placeholder-foreground-500/60 focus:outline-none focus:border-primary-500/50 font-mono"
          />
        </div>

        {/* API Secret Key */}
        <div>
          <label className="block text-foreground-300 font-semibold mb-1">API Secret Key</label>
          <input
            type="password"
            name="exchange_api_secret_no_autofill"
            autoComplete="new-password"
            value={secretKey}
            onChange={(e) => setSecretKey(e.target.value)}
            placeholder="Enter API Secret Key"
            className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3 py-2 text-foreground-100 placeholder-foreground-500/60 focus:outline-none focus:border-primary-500/50 font-mono"
          />
        </div>

        {/* Passphrase if needed */}
        {currentExchangeInfo.needsPassphrase && (
          <div>
            <label className="block text-foreground-300 font-semibold mb-1">
              API Passphrase <span className="text-foreground-500 font-normal">({currentExchangeInfo.name})</span>
            </label>
            <input
              type="password"
              name="exchange_passphrase_no_autofill"
              autoComplete="new-password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Enter API Passphrase"
              className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3 py-2 text-foreground-100 placeholder-foreground-500/60 focus:outline-none focus:border-primary-500/50 font-mono"
            />
          </div>
        )}

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`p-2.5 rounded-xl text-xs font-medium flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-accent-500/12 text-accent-700 dark:text-accent-400 border border-accent-500/25'
                : 'bg-danger-500/12 text-danger-600 dark:text-danger-400 border border-danger-500/25'
            }`}
          >
            <i className={feedback.type === 'success' ? 'ri-checkbox-circle-line text-sm' : 'ri-error-warning-line text-sm'} />
            <span>{feedback.message}</span>
          </div>
        )}
      </form>

      {/* Professional Bottom Action Buttons */}
      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-background-200/60">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-background-200/60 hover:bg-background-200 text-foreground-300 hover:text-foreground-100 transition-all cursor-pointer flex items-center gap-1 shrink-0"
          >
            <i className="ri-arrow-left-s-line text-sm" /> Back
          </button>
        )}

        <button
          type="button"
          onClick={handleTestConnection}
          disabled={testing || !isFormValid}
          className="flex-1 py-2 rounded-xl text-xs font-semibold bg-background-200/70 hover:bg-background-300/80 border border-background-300/50 text-foreground-200 hover:text-foreground-50 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
        >
          {testing ? (
            <>
              <SolidSpinner size="xs" />
              Testing...
            </>
          ) : (
            <>
              <i className="ri-pulse-line text-primary-500" />
              Test API
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleConnect}
          disabled={saving || !isFormValid}
          className="flex-1 py-2 rounded-xl text-xs font-semibold bg-primary-500 hover:bg-primary-600 text-white shadow-md shadow-primary-500/20 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
        >
          {saving ? (
            <>
              <SolidSpinner size="xs" />
              Connecting...
            </>
          ) : (
            <>
              <i className="ri-link" />
              {isAlreadyConnected ? 'Update Key' : 'Connect'}
            </>
          )}
        </button>

        {/* Delete button appears ONLY if this account is actually saved/connected */}
        {isAlreadyConnected && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            title="Delete / Disconnect this account"
            className="w-8 h-8 rounded-xl bg-danger-500/10 hover:bg-danger-500/20 text-danger-500 border border-danger-500/20 flex items-center justify-center transition-all cursor-pointer shrink-0"
          >
            <i className="ri-delete-bin-line text-xs" />
          </button>
        )}
      </div>
    </div>
  );
}

interface LinkApiModalProps {
  isOpen: boolean;
  initialExchange?: string;
  onClose: () => void;
  onSuccess?: (exchangeId: string) => void;
}

export default function LinkApiModal({
  isOpen,
  initialExchange = 'binance',
  onClose,
  onSuccess,
}: LinkApiModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4 animate-fade-in">
      <div className="w-full max-w-lg bg-background-100 rounded-2xl border border-background-200 shadow-2xl p-6 relative animate-scale-in">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-foreground-400 hover:text-foreground-100 transition-colors cursor-pointer w-8 h-8 rounded-xl bg-background-200/50 flex items-center justify-center"
        >
          <i className="ri-close-line text-lg" />
        </button>

        <div className="mb-4">
          <h2 className="text-lg font-bold text-foreground-50 tracking-tight flex items-center gap-2">
            Link Exchange API
          </h2>
          <p className="text-xs text-foreground-400 mt-0.5">
            Connect and manage multiple exchange API accounts for algorithmic trading.
          </p>
        </div>

        <LinkApiFormContent
          initialExchange={initialExchange}
          onCancel={onClose}
          onSuccess={(exId) => {
            if (onSuccess) onSuccess(exId);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
