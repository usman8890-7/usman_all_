# RSC Solid Strategy - Git, Team Workflow, Deploy Guide

# Step 1: Tracked Files Ko Add Karein

    git add -u

# Step 2: Changes Ko Commit Karein

    git commit -m "???"

# Step 3: Branch hassan_ali Par Push Karein

    git push origin hassan_ali

# Step 4: main Branch Par Reset Aur Force Push

    git checkout main
    git reset --hard hassan_ali
    git push origin main --force
    git checkout hassan_ali
# Step 5: Dubara Local working branch hassan_ali Par Switch Karein

    .\deploy.bat
    .\deploy.bat --no-pause

------------------------------------------------
------------------------------------------------



# 1. Jo temporary database files modified hain unhe temporarily save (stash) karein:
git stash

# If shows any error!

git stash pop

# 2. Main branch par switch karein:
git checkout main

# 3. Origin se main branch ka latest code pull karein:
git pull origin main

# 4. Apne hassan_ali branch ke kaam ko main mein merge karein:
git merge hassan_ali

# 5. Merged code ko GitHub/Origin main par push karein:
git push origin main

# 6. Wapas apne hassan_ali branch par switch karein (taaki aage ka kaam wahan ho sake):
git checkout hassan_ali

# 7. Apni temporarily stashed database files ko wapas restore karein:
git stash pop





Ye guide Hassan Ali owner ke liye aur M. Usman developer ke liye hai.
Goal ye hai ke `main` branch safe rahe, Usman apni branch par kaam kare, Hassan test karke merge kare, phir server deploy ho.

Current branches:

```powershell
main
hassan_ali
m_usman
```

Rule simple hai:

- `main` final stable code ke liye hai.
- `hassan_ali` Hassan ka testing/review branch hai.
- `m_usman` Usman ka development branch hai.
- Usman direct `main` par push nahi karega.
- Hassan review/test ke baad hi `m_usman` ka kaam `main` mein merge karega.

## 1. First Time Setup - Dono Developers

Repo clone karne ke liye:

```powershell
git clone https://github.com/husnai30010-cloud/rsc_solid_strategy.git
cd rsc_solid_strategy
```

Remote check:

```powershell
git remote -v
```

Latest branches download:

```powershell
git fetch origin
```

Branches check:

```powershell
git branch -a
```

## 2. M. Usman Workflow - Developer

Usman hamesha apni branch par kaam kare.

Start of day:

```powershell
cd D:\rsc_solid_strategy
git fetch origin
git checkout m_usman
git pull origin m_usman
```

Main se latest code apni branch mein lane ke liye:

```powershell
git merge origin/main
```

Agar conflict aaye to files open karke conflict fix kare, phir:

```powershell
git status
git add .
git commit -m "Resolve merge conflicts with main"
```

Kaam karne ke baad status check:

```powershell
git status
```

Sirf apna kaam add kare:

```powershell
git add path\to\changed_file.py
git add dashboard\frontend\components\example.tsx
```

Agar Usman ko apni sari intentional changes add karni hon:

```powershell
git add .
```

Commit:

```powershell
git commit -m "Explain what changed"
```

Apni branch GitHub par upload:

```powershell
git push origin m_usman
```

Usman ka kaam yahin complete hai. Usman `main` par push nahi karega.

## 3. Hassan Ali Workflow - Owner

Hassan ka kaam hai Usman ka code lana, test karna, apne kaam ke sath merge karna, phir `main` save/deploy karna.

Start of day:

```powershell
cd D:\rsc_solid_strategy
git fetch origin
git checkout main
git pull origin main
```

Apni review/testing branch update:

```powershell
git checkout hassan_ali
git pull origin hassan_ali
git merge origin/main
```

Usman ka kaam Hassan branch mein lana:

```powershell
git fetch origin
git merge origin/m_usman
```

Agar conflict aaye:

```powershell
git status
```

Conflict wali files open karo, final code choose karo, phir:

```powershell
git add .
git commit -m "Merge Usman work into Hassan review branch"
```

## 4. Hassan Testing Commands

Python syntax check:

```powershell
python -m py_compile backtest\execution_rules.py backtest\engine.py dashboard\backend\app\core\bot_engine.py dashboard\backend\app\workers\bot_worker.py
```

Backend import check:

```powershell
cd dashboard\backend
python -c "import app.core.bot_engine; import app.workers.bot_worker; print('imports ok')"
cd ..\..
```

Frontend build/test, agar dependencies installed hain:

```powershell
cd dashboard\frontend
npm run build
cd ..\..
```

Local dashboard run karna ho:

```powershell
.\START_ALL_HOT_RELOAD.bat
```

## 5. Hassan - Tested Code Ko Main Mein Merge Karna

Jab Hassan satisfied ho ke Usman ka kaam aur apna kaam sahi chal raha hai:

```powershell
git checkout main
git pull origin main
git merge hassan_ali
```

Final status:

```powershell
git status
```

Final commit agar merge ne commit nahi banaya:

```powershell
git add .
git commit -m "Merge reviewed daily work"
```

GitHub main par save:

```powershell
git push origin main
```

## 6. Server Deploy - Sirf Hassan

Jab `main` par final tested code push ho jaye, deploy:

```powershell
.\deploy.bat
```

Deploy ke baad server check:

```powershell
ssh -i vps_key.pem ubuntu@84.235.255.107 "docker ps"
```

Backend logs:

```powershell
ssh -i vps_key.pem ubuntu@84.235.255.107 "docker logs --tail 80 rsc_backend"
```

Worker logs:

```powershell
ssh -i vps_key.pem ubuntu@84.235.255.107 "docker logs --tail 80 rsc_arq_worker"
```

## 7. Daily End Routine

Usman daily end:

```powershell
git checkout m_usman
git status
git add .
git commit -m "Daily work update"
git push origin m_usman
```

Hassan daily end after testing:

```powershell
git checkout hassan_ali
git status
git add .
git commit -m "Hassan daily reviewed work"
git push origin hassan_ali
```

Final stable save:

```powershell
git checkout main
git pull origin main
git merge hassan_ali
git push origin main
```

## 8. Extra Files Ko Kaise Handle Karna Hai

Pehle status dekho:

```powershell
git status --short
```

Meaning:

- `M file` means file modified hai.
- `?? file` means new untracked file hai.
- `D file` means file delete ho chuki hai local mein.

Tracked files list:

```powershell
git ls-files
```

Untracked files list:

```powershell
git ls-files --others --exclude-standard
```

Deleted tracked files list:

```powershell
git status --short | Select-String "^ D|^D "
```

### Extra CSV Data Files

CSV candle files usually runtime/backtest cache hoti hain. Agar file important seed data hai, commit karo. Agar sirf temporary downloaded candles hain, commit na karo.

Example important BTC file commit karni ho:

```powershell
git add data\BTCUSDT_futures_1h.csv
git commit -m "Add BTC futures 1h seed data"
```

Temporary new CSV files ignore/delete karni hon to pehle list:

```powershell
git ls-files --others --exclude-standard data
```

Delete only after review:

```powershell
Remove-Item -LiteralPath data\EXAMPLEUSDT_futures_1h.csv
```

### Deleted Files

Agar file waqai project se remove karni hai:

```powershell
git add path\to\deleted_file.py
git commit -m "Remove unused file"
```

Agar galti se delete ho gai aur wapis chahiye:

```powershell
git restore path\to\deleted_file.py
```

Example:

```powershell
git restore test_integration.py
```

### Unwanted Local Changes Wapis Karna

Single file wapis:

```powershell
git restore path\to\file.py
```

Staged file unstage:

```powershell
git restore --staged path\to\file.py
```

Important: `git reset --hard` use na karo jab tak 100% sure na ho, kyun ke wo local changes delete kar deta hai.

## 9. Main Branch Protection - GitHub Settings

GitHub par jao:

```text
Repository > Settings > Branches > Add branch protection rule
```

Branch name:

```text
main
```

Recommended options:

- Require a pull request before merging: ON
- Require approvals: ON
- Restrict who can push to matching branches: ON
- Allow only Hassan Ali owner to push/merge main
- Usman ko direct main push access na do

Iske baad Usman apni `m_usman` branch par push karega, Pull Request banayega, Hassan review/test/merge karega.

## 10. Pull Request Flow

Usman:

```powershell
git checkout m_usman
git pull origin m_usman
git push origin m_usman
```

GitHub par:

```text
Pull requests > New pull request
base: main
compare: m_usman
Create pull request
```

Hassan:

```powershell
git fetch origin
git checkout hassan_ali
git pull origin hassan_ali
git merge origin/m_usman
```

Test karo. Sab ok ho to GitHub PR merge karo ya local se:

```powershell
git checkout main
git pull origin main
git merge origin/m_usman
git push origin main
```

## 11. Best Safety Rules

- `main` par direct experiment na karo.
- Har banda apni branch mein kaam kare.
- Push se pehle `git status` zaroor dekho.
- Deploy sirf tested `main` se karo.
- Secrets, `.env`, database, `vps_key.pem`, logs commit na karo.
- Extra generated CSV files commit karne se pehle decide karo ke wo permanent seed data hain ya temporary cache.
- Delete hui files ko blindly commit na karo. Pehle confirm karo ke file unused hai.
