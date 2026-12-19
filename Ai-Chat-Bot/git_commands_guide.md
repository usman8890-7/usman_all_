# Git Version Control Reference Manual

This document outlines all essential Git commands to initialize repositories, stage and commit changes, manage remotes, handle branching/merging, resolve conflicts, stash progress, and navigate repository history.

A professional PDF copy of this documentation has been successfully generated in your project root directory at:
[`/home/usman/LocalDisk/Ai-Chat-Bot/Git_Commands_Operation_Manual.pdf`](file:///home/usman/LocalDisk/Ai-Chat-Bot/Git_Commands_Operation_Manual.pdf)

---

## 1. Initializing & Cloning Repositories
Create new local projects or download copies from remote servers.

```bash
# Initialize a local Git repository in your current directory
git init

# Clone a remote repository via HTTPS
git clone https://github.com/usman8890-7/Ai-Chat-Bot.git

# Clone a remote repository via SSH
git clone git@github.com:usman8890-7/Ai-Chat-Bot.git
```

### Git Identity Settings
Every Git commit uses these details to track authorship.
```bash
# Configure global settings (applies to all projects on this machine)
git config --global user.name "Your Name"
git config --global user.email "your.email@example.com"

# Configure local settings (applies only to the current repository)
git config user.name "Your Name"
git config user.email "your.email@example.com"
```

---

## 2. Tracking, Staging & Committing
Manage modifications inside the working directory, stage changes, and create commit snapshots.

```bash
# Check the status of your working directory (shows untracked/modified/staged files)
git status

# Stage a specific file
git add path/to/file.py

# Stage all modified and new files in the current folder
git add .

# View changes made in the working directory (unstaged modifications)
git diff

# View changes that are staged and ready to be committed
git diff --staged

# Commit staged changes with an inline message
git commit -m "Commit description message"

# Stage all tracked files and commit them in one step
git commit -am "Commit message for modified files"
```

---

## 3. Pushing & Uploading to Remotes
Transmit local commit history to a remote repository server.

```bash
# Push committed changes to the 'main' branch on the remote server
git push origin main

# Push a new local branch to the remote server and set tracking information
git push -u origin feature-branch-name

# View registered remote repositories and their URLs
git remote -v

# Link a local repository to a remote repository URL
git remote add origin https://github.com/usman8890-7/Ai-Chat-Bot.git
```

---

## 4. Pulling & Fetching Updates
Synchronize your local repository with updates made by other developers.

```bash
# Fetch remote updates and automatically merge them into your active branch
git pull origin main

# Fetch metadata changes from the remote without merging them into your files
git fetch origin
```

---

## 5. Branching & Merging
Develop features, apply hotfixes, and merge code branches.

```bash
# List all local branches
git branch

# List both local and remote branches
git branch -a

# Create a new branch (without switching to it)
git branch feature-name

# Switch to a branch
git checkout feature-name   # Or: git switch feature-name

# Create a new branch and switch to it in one command
git checkout -b feature-name   # Or: git switch -c feature-name

# Merge commits from 'feature-name' into your active branch
git merge feature-name

# Delete a branch locally (safely prevents deletion if modifications are unmerged)
git branch -d feature-name

# Force delete a branch (discards all commits on that branch)
git branch -D feature-name
```

---

## 6. Resolving Merge Conflicts
When merge conflicts occur:

1. Open conflicting files. Find boundary markers:
   ```txt
   <<<<<<< HEAD
   [Your local changes on active branch]
   =======
   [Changes coming from the merging branch]
   >>>>>>> branch-name
   ```
2. Manually edit files to resolve conflicts, removing all conflict markers (`<<<<<<<`, `=======`, `>>>>>>>`).
3. Save the resolved files.
4. Stage the files:
   ```bash
   git add [resolved-file-path]
   ```
5. Complete the merge commit:
   ```bash
   git commit -m "Resolve merge conflicts in [file name]"
   ```

---

## 7. Stashing (Temporary Workspaces)
Save active work in a temporary stack to return to a clean working directory.

```bash
# Save active modifications to the stash stack
git stash

# Save modifications with an explanatory description message
git stash save "WIP: Styling chat console"

# List all stashed entries
git stash list

# Apply the top stash entry and delete it from the stash stack
git stash pop

# Apply the top stash entry but retain it in the stash stack
git stash apply

# Apply a specific stash entry from the list by its index
git stash apply stash@{1}

# Delete a specific stash entry from the stack
git stash drop stash@{0}

# Delete all stashed entries
git stash clear
```

---

## 8. History Logs & Reversions
Explore commit history logs or revert/reset changes.

```bash
# Show commit logs
git log

# Show commit logs in a single-line format
git log --oneline

# Show a graph tree layout of all branches
git log --graph --oneline --all

# Safe revert: Create a new commit that applies the exact opposite changes of a past commit
git revert [commit-sha-hash]

# Soft reset: Undo commits but keep all files modified in the staging area
git reset --soft HEAD~1

# Mixed reset: Undo commits and unstage files, but keep changes in working directory
git reset HEAD~1

# Hard reset: Undo commits, unstage files, and discard all changes (destructive)
git reset --hard HEAD~1
```
