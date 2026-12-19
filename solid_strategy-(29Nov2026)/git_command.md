# 🚀 Solid Strategy — Essential Commands Guide

## A comprehensive, professional reference guide for running, building, testing, and managing Git version control for the **Solid Strategy** platform.

# 1️⃣ Apni current branch (hassan_ali) par Commit aur Push karne ke liye:

    git add .

    git commit -m "style(signals-mobile): align top live scanner feed status into a single sleek horizontal line on mobile"

    git push origin hassan_ali

# 2️⃣ main branch mein Merge aur Push karne ke liye (Production):

    git checkout main

    git pull origin main

    git merge hassan_ali

    git push origin main

---

## 💻 1. Development & Build Commands

### Start Local Development Server

Run the local Vite development server with hot-module replacement (HMR):

```bash
npm run dev
```

### Production Build

Typecheck and compile the production bundle into the `out/` directory:

```bash
npm run build
```

### Preview Production Build

Locally preview the generated production build:

```bash
npm run preview
```

### Linting & Formatting

Check codebase for linting issues:

```bash
npm run lint
```

---

## 🌿 2. Git Workflow Commands

### 🟢 A. Save & Push Changes to Current Working Branch (`hassan_ali`)

Use these commands to stage, commit, and push your latest code changes:

```bash
# 1. Stage all modified and new files
git add .

# 2. Commit changes with a descriptive message
git commit -m "???"

# 3. Push commits to remote branch
git push origin hassan_ali
```

---

### 🔵 B. Merge Working Branch into `main` and Push to Production

Use these commands to merge your tested changes from `hassan_ali` into the `main` production branch:

```bash
# 1. Switch to main branch
git checkout main

# 2. Pull latest changes from remote main
git pull origin main

# 3. Merge hassan_ali into main
git merge hassan_ali

# 4. Push updated main branch to remote repository
git push origin main

# 5. Switch back to your working branch
git checkout hassan_ali
```

---

### 🟡 C. Check Status & Inspect History

```bash
# Check current branch and staged/unstaged changes
git status

# View current active and available branches
git branch

# View recent commit history (last 5 commits)
git log -n 5 --oneline

# Undo last local uncommitted changes (hard reset working tree)
git restore .
```

---

## 🔀 3. Branch Management Commands

```bash
# Create and switch to a new feature branch
git checkout -b feature/new-feature-name

# Switch to an existing branch
git checkout branch-name

# Fetch all remote branches from GitHub
git fetch --all

# Delete a local branch (after merging)
git branch -d branch-name
```

---

## 🧹 4. Troubleshooting & Maintenance Commands

```bash
# Clean reinstall of node_modules (Windows PowerShell)
Remove-Item -Recurse -Force node_modules
Remove-Item package-lock.json
npm install

# Force clear Vite build cache
npx vite --force
```

---

_Document created for **Solid Strategy** development team._ ⚡
