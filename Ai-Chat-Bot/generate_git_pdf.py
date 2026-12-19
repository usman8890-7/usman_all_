import os
import sys
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.pdfgen import canvas

class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            
            self.saveState()
            self.setFont("Helvetica", 8)
            self.setFillColor(colors.HexColor("#475569"))
            
            # Running header (pages 2+)
            if self._pageNumber > 1:
                self.drawString(54, 750, "GIT VERSION CONTROL OPERATIONS GUIDE")
                self.drawRightString(612 - 54, 750, "Commands, Workflows & Best Practices")
                self.setStrokeColor(colors.HexColor("#CBD5E1"))
                self.setLineWidth(0.5)
                self.line(54, 742, 612 - 54, 742)
            
            # Running footer (pages 2+)
            if self._pageNumber > 1:
                self.drawString(54, 36, "Powered By: usmanrauf490@gmail.com | 03150708890")
                self.drawRightString(612 - 54, 36, f"Page {self._pageNumber} of {num_pages}")
                self.setStrokeColor(colors.HexColor("#CBD5E1"))
                self.setLineWidth(0.5)
                self.line(54, 48, 612 - 54, 48)
                
            self.restoreState()
            canvas.Canvas.showPage(self)
        canvas.Canvas.save(self)


def get_divider():
    t = Table([['']], colWidths=[504], rowHeights=[1])
    t.setStyle(TableStyle([
        ('LINEBELOW', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
        ('BOTTOMPADDING', (0,0), (-1,-1), 0),
        ('TOPPADDING', (0,0), (-1,-1), 0),
    ]))
    return t


def build_pdf(filename="Git_Commands_Operation_Manual.pdf"):
    doc = SimpleDocTemplate(
        filename,
        pagesize=letter,
        leftMargin=54,
        rightMargin=54,
        topMargin=72,
        bottomMargin=72
    )

    styles = getSampleStyleSheet()
    
    # Custom colors
    c_primary = colors.HexColor("#0F172A")   # Slate 900
    c_secondary = colors.HexColor("#0284C7") # Sky 600
    c_dark = colors.HexColor("#1E293B")      # Slate 800
    c_text = colors.HexColor("#475569")      # Slate 600
    c_light_bg = colors.HexColor("#F8FAFC")  # Slate 50
    c_border = colors.HexColor("#E2E8F0")    # Slate 200

    styles.add(ParagraphStyle(
        name='DocTitle',
        fontName='Helvetica-Bold',
        fontSize=22,
        leading=28,
        textColor=c_primary,
        alignment=1,
        spaceAfter=10
    ))
    
    styles.add(ParagraphStyle(
        name='DocSubtitle',
        fontName='Helvetica',
        fontSize=11,
        leading=15,
        textColor=c_secondary,
        alignment=1,
        spaceAfter=30
    ))

    styles.add(ParagraphStyle(
        name='DocMetaLabel',
        fontName='Helvetica-Bold',
        fontSize=9.5,
        leading=14,
        textColor=c_primary
    ))

    styles.add(ParagraphStyle(
        name='DocMetaVal',
        fontName='Helvetica',
        fontSize=9.5,
        leading=14,
        textColor=c_text
    ))

    styles.add(ParagraphStyle(
        name='SecH1',
        fontName='Helvetica-Bold',
        fontSize=14,
        leading=18,
        textColor=c_primary,
        spaceBefore=16,
        spaceAfter=8,
        keepWithNext=True
    ))

    styles.add(ParagraphStyle(
        name='SecH2',
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=15,
        textColor=c_secondary,
        spaceBefore=12,
        spaceAfter=6,
        keepWithNext=True
    ))

    styles.add(ParagraphStyle(
        name='ManualBody',
        fontName='Helvetica',
        fontSize=9.5,
        leading=13.5,
        textColor=c_text,
        spaceBefore=4,
        spaceAfter=4
    ))

    styles.add(ParagraphStyle(
        name='ManualBullet',
        fontName='Helvetica',
        fontSize=9.5,
        leading=13.5,
        textColor=c_text,
        leftIndent=15,
        firstLineIndent=-10,
        spaceBefore=2,
        spaceAfter=2
    ))

    styles.add(ParagraphStyle(
        name='ManualCode',
        fontName='Courier',
        fontSize=8,
        leading=10.5,
        textColor=colors.HexColor("#0F172A"),
        spaceBefore=6,
        spaceAfter=6
    ))

    story = []

    # ==========================================
    # PAGE 1: COVER PAGE
    # ==========================================
    story.append(Spacer(1, 80))
    
    header_data = [[
        Paragraph("<font color='white'><b>GIT OPERATIONS &amp; CHEAT SHEET MANUAL</b></font>", 
                  ParagraphStyle('BoxText', fontName='Helvetica-Bold', fontSize=15, alignment=1))
    ]]
    header_table = Table(header_data, colWidths=[504], rowHeights=[60])
    header_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), c_primary),
        ('ALIGN', (0,0), (-1,-1), 'CENTER'),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 15),
    ]))
    story.append(header_table)
    story.append(Spacer(1, 30))

    story.append(Paragraph("Git Version Control Operations Guide<br/>For Code Synchronization", styles['DocTitle']))
    story.append(Paragraph("A Step-by-Step Blueprint to Clone, Track, Stage, Commit, Push, Branch, and Resolve Conflicts", styles['DocSubtitle']))
    
    story.append(Spacer(1, 100))

    meta_data = [
        [Paragraph("Document Ref:", styles['DocMetaLabel']), Paragraph("GIT-MAN-2026-V1", styles['DocMetaVal'])],
        [Paragraph("Target Audience:", styles['DocMetaLabel']), Paragraph("Software Engineers, Developers, DevOps Administrators", styles['DocMetaVal'])],
        [Paragraph("Tool Scope:", styles['DocMetaLabel']), Paragraph("Git Core Engine, GitHub / GitLab Integrations", styles['DocMetaVal'])],
        [Paragraph("Author Contact:", styles['DocMetaLabel']), Paragraph("usmanrauf490@gmail.com | +92 315 0708890", styles['DocMetaVal'])],
        [Paragraph("Released Date:", styles['DocMetaLabel']), Paragraph("August 2, 2026", styles['DocMetaVal'])],
    ]
    meta_table = Table(meta_data, colWidths=[150, 354])
    meta_table.setStyle(TableStyle([
        ('LINEBELOW', (0,0), (-1,-1), 0.5, c_border),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('TOPPADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(meta_table)
    
    story.append(PageBreak())

    # ==========================================
    # PAGE 2: TABLE OF CONTENTS
    # ==========================================
    story.append(Paragraph("TABLE OF CONTENTS", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 15))

    toc_data = [
        [Paragraph("<b>1. Overview of Git Version Control</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 3", styles['DocMetaLabel'])],
        [Paragraph("<b>2. Step 1: Initializing &amp; Cloning Repositories</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 3", styles['DocMetaLabel'])],
        [Paragraph("<b>3. Step 2: Tracking, Staging &amp; Committing Changes</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 4", styles['DocMetaLabel'])],
        [Paragraph("<b>4. Step 3: Pushing &amp; Uploading to Remote Server</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 5", styles['DocMetaLabel'])],
        [Paragraph("<b>5. Step 4: Pulling &amp; Synchronizing Changes</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 5", styles['DocMetaLabel'])],
        [Paragraph("<b>6. Step 5: Branching &amp; Feature Isolation</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 6", styles['DocMetaLabel'])],
        [Paragraph("<b>7. Step 6: Resolving Merge Conflicts</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 6", styles['DocMetaLabel'])],
        [Paragraph("<b>8. Step 7: Stashing &amp; Temporary Workspaces</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 7", styles['DocMetaLabel'])],
        [Paragraph("<b>9. Step 8: History, Logs &amp; Reversion Commands</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 8", styles['DocMetaLabel'])],
    ]
    toc_table = Table(toc_data, colWidths=[200, 254, 50])
    toc_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'BOTTOM'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(toc_table)
    
    story.append(PageBreak())

    # ==========================================
    # PAGE 3: 1. OVERVIEW & STEP 1 (INITIALIZING / CLONING)
    # ==========================================
    story.append(Paragraph("1. OVERVIEW OF GIT VERSION CONTROL", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "Git is a distributed version control system designed to handle everything from small to very large projects "
        "with speed and efficiency. Unlike centralized VCS, every developer's working copy of the code is a "
        "full-fledged repository that contains the entire history of commits, allowing branch creation and local merges "
        "without needing connection to a central network host.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 10))

    story.append(Paragraph("2. STEP 1: INITIALIZING &amp; CLONING REPOSITORIES", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "Before tracking files, a repository must be initialized or cloned from a remote server (such as GitHub, GitLab, or Bitbucket).",
        styles['ManualBody']
    ))
    
    story.append(Paragraph("<b>2.1 Initializing a New Local Repository</b>", styles['SecH2']))
    story.append(Paragraph(
        "To start tracking files inside an existing directory on your machine:",
        styles['ManualBody']
    ))
    story.append(Paragraph("<code># Navigate to your folder and initialize Git<br/>git init</code>", styles['ManualCode']))

    story.append(Paragraph("<b>2.2 Cloning an Existing Remote Repository</b>", styles['SecH2']))
    story.append(Paragraph(
        "To download a complete copy of an existing project and its history from a remote URL:",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># Clone via HTTPS<br/>"
        "git clone https://github.com/username/project-name.git<br/><br/>"
        "# Clone via SSH (Secure Shell - recommended for auto-authentication)<br/>"
        "git clone git@github.com:username/project-name.git</code>", 
        styles['ManualCode']
    ))

    story.append(Paragraph("<b>2.3 Configuring Git Identity Details</b>", styles['SecH2']))
    story.append(Paragraph(
        "Set your user name and email address. This is critical because every Git commit uses this information:",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># Configure identity globally (for all projects)<br/>"
        "git config --global user.name \"Your Name\"<br/>"
        "git config --global user.email \"your.email@example.com\"<br/><br/>"
        "# Configure locally (only for current project repository)<br/>"
        "git config user.name \"Your Name\"<br/>"
        "git config user.email \"your.email@example.com\"</code>",
        styles['ManualCode']
    ))

    story.append(PageBreak())

    # ==========================================
    # PAGE 4: STEP 2 (TRACKING / COMMITTING)
    # ==========================================
    story.append(Paragraph("3. STEP 2: TRACKING, STAGING &amp; COMMITTING", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "Git relies on a three-stage architecture: the <b>Working Directory</b> (untracked/modified files), "
        "the <b>Staging Area/Index</b> (files ready to be committed), and the <b>Repository</b> (committed state history).",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 10))

    story.append(Paragraph("<b>3.1 Checking Repository Status</b>", styles['SecH2']))
    story.append(Paragraph(
        "To inspect which files have modifications, are untracked, or are staged for the next commit:",
        styles['ManualBody']
    ))
    story.append(Paragraph("<code>git status</code>", styles['ManualCode']))

    story.append(Paragraph("<b>3.2 Staging (Adding) Files for Commit</b>", styles['SecH2']))
    story.append(Paragraph(
        "Before committing modifications, files must be added to the Staging area. You can stage individual files, folders, or all changes:",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># Stage a single file<br/>"
        "git add path/to/file.py<br/><br/>"
        "# Stage all modified and new files in the current folder<br/>"
        "git add .<br/><br/>"
        "# Stage all files in the entire project workspace<br/>"
        "git add -A</code>",
        styles['ManualCode']
    ))

    story.append(Paragraph("<b>3.3 Committing Staged Changes</b>", styles['SecH2']))
    story.append(Paragraph(
        "A commit creates a permanent snapshot of the staged changes in the repository history, tagged with a message:",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># Commit changes with a descriptive inline message<br/>"
        "git commit -m \"Fix database connection pool leakage\"<br/><br/>"
        "# Stage all tracked modifications and commit them in one command<br/>"
        "git commit -am \"Update configurations for production build\"</code>",
        styles['ManualCode']
    ))

    story.append(Paragraph("<b>3.4 Reviewing Changes before Staging</b>", styles['SecH2']))
    story.append(Paragraph(
        "To see the exact line-by-line additions (+) and deletions (-) in your modified files:",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># Show changes between working directory and staging area<br/>"
        "git diff<br/><br/>"
        "# Show staged changes ready for commit<br/>"
        "git diff --staged</code>",
        styles['ManualCode']
    ))

    story.append(PageBreak())

    # ==========================================
    # PAGE 5: STEP 3 & 4 (PUSHING & PULLING)
    # ==========================================
    story.append(Paragraph("4. STEP 3: PUSHING &amp; UPLOADING TO REMOTE", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "Pushing transmits your local commits to a remote server repository (like GitHub).",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>4.1 Pushing Local Commits</b>", styles['SecH2']))
    story.append(Paragraph(
        "Push commits on your active branch. Specify the remote name (usually `origin`) and the branch name:",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># Push changes to origin main branch<br/>"
        "git push origin main<br/><br/>"
        "# Set upstream tracking on push (needed only for the first push of a new branch)<br/>"
        "git push -u origin feature-auth-flow</code>",
        styles['ManualCode']
    ))

    story.append(Paragraph("<b>4.2 Managing Remote Connections</b>", styles['SecH2']))
    story.append(Paragraph(
        "Check or register remote repositories mapped to your local repo:",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># View names and URLs of registered remotes<br/>"
        "git remote -v<br/><br/>"
        "# Associate a local repository with a remote repository URL<br/>"
        "git remote add origin https://github.com/user/repo.git</code>",
        styles['ManualCode']
    ))
    story.append(Spacer(1, 10))

    story.append(Paragraph("5. STEP 4: PULLING &amp; SYNCHRONIZING", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "To synchronize your local workspace with modifications made by other developers on the remote server:",
        styles['ManualBody']
    ))
    
    story.append(Paragraph("<b>5.1 Pulling Remote Changes</b>", styles['SecH2']))
    story.append(Paragraph(
        "A `git pull` fetches commits from the remote server and merges them into your active local branch:",
        styles['ManualBody']
    ))
    story.append(Paragraph("<code>git pull origin main</code>", styles['ManualCode']))

    story.append(Paragraph("<b>5.2 Fetching Changes Without Merging</b>", styles['SecH2']))
    story.append(Paragraph(
        "Fetches updates from the remote repository metadata but does not alter your local working files:",
        styles['ManualBody']
    ))
    story.append(Paragraph("<code>git fetch origin</code>", styles['ManualCode']))

    story.append(PageBreak())

    # ==========================================
    # PAGE 6: STEP 5 & 6 (BRANCHING & CONFLICTS)
    # ==========================================
    story.append(Paragraph("6. STEP 5: BRANCHING &amp; FEATURE ISOLATION", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "Branches allow you to develop features, fix bugs, or test ideas in an isolated context "
        "without affecting the stable main codebase.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>6.1 Branch Management Commands</b>", styles['SecH2']))
    story.append(Paragraph(
        "<code># List all local branches (highlighting active branch with *)<br/>"
        "git branch<br/><br/>"
        "# List both local and remote-tracking branches<br/>"
        "git branch -a<br/><br/>"
        "# Create a new branch but do not switch to it<br/>"
        "git branch feature-dashboard<br/><br/>"
        "# Delete a branch locally (fails if changes are not merged)<br/>"
        "git branch -d feature-dashboard<br/><br/>"
        "# Force delete a branch (discarding all commits on it)<br/>"
        "git branch -D feature-dashboard</code>",
        styles['ManualCode']
    ))

    story.append(Paragraph("<b>6.2 Switching Between Branches</b>", styles['SecH2']))
    story.append(Paragraph(
        "<code># Switch to an existing branch<br/>"
        "git checkout main &nbsp;&nbsp;&nbsp;# (Or: git switch main)<br/><br/>"
        "# Create a new branch and immediately switch to it in one step<br/>"
        "git checkout -b feature-chat &nbsp;&nbsp;&nbsp;# (Or: git switch -c feature-chat)</code>",
        styles['ManualCode']
    ))

    story.append(Paragraph("<b>6.3 Merging Branches</b>", styles['SecH2']))
    story.append(Paragraph(
        "To combine commits from a feature branch into your main branch:",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># 1. Switch to the target destination branch<br/>"
        "git checkout main<br/><br/>"
        "# 2. Merge commits from the source branch<br/>"
        "git merge feature-chat</code>",
        styles['ManualCode']
    ))
    story.append(Spacer(1, 10))

    story.append(Paragraph("7. STEP 6: RESOLVING MERGE CONFLICTS", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "Conflicts occur when two branches modify the same line in a file, or one branch deletes a file "
        "that the other modified. Git cannot decide which change takes precedence and halts the merge.",
        styles['ManualBody']
    ))
    
    story.append(Paragraph("<b>Conflict Resolution Protocol</b>", styles['SecH2']))
    story.append(Paragraph(
        "1. Open conflict files. Locate markers: <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD</code>, <code>=======</code>, <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt; branch-name</code>.<br/>"
        "2. Manually clean up code. Select which changes to keep and remove all Git boundary markers.<br/>"
        "3. Save files and stage them: <code>git add [resolved-file]</code>.<br/>"
        "4. Finish the merge commit: <code>git commit -m \"Resolve merge conflicts in hero section\"</code>.",
        styles['ManualBody']
    ))

    story.append(PageBreak())

    # ==========================================
    # PAGE 7: STEP 7 (STASHING)
    # ==========================================
    story.append(Paragraph("8. STEP 7: STASHING &amp; TEMPORARY WORKSPACES", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "Stashing takes modified tracked files and saves them on a local stack, reverting your working directory "
        "back to a clean state matching the `HEAD` commit. This is useful when you need to switch branches "
        "quickly but are not ready to commit your active changes.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 10))

    story.append(Paragraph("<b>8.1 Save Changes to Stash</b>", styles['SecH2']))
    story.append(Paragraph(
        "Save active changes to the stash. You can add a message to identify the stash entry:",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># Save changes to stash stack<br/>"
        "git stash<br/><br/>"
        "# Save changes with an explanatory description message<br/>"
        "git stash save \"WIP: Chat input styling incomplete\"</code>",
        styles['ManualCode']
    ))

    story.append(Paragraph("<b>8.2 Listing Stashed Changes</b>", styles['SecH2']))
    story.append(Paragraph(
        "To inspect saved entries stored in your local stash list:",
        styles['ManualBody']
    ))
    story.append(Paragraph("<code>git stash list</code>", styles['ManualCode']))

    story.append(Paragraph("<b>8.3 Restoring Stashed Changes</b>", styles['SecH2']))
    story.append(Paragraph(
        "Restore changes back to your working directory. You can apply the changes while keeping them in the stash, "
        "or pop them (apply and delete from stash):",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># Apply the top stash entry and remove it from the stash stack<br/>"
        "git stash pop<br/><br/>"
        "# Apply the top stash entry but retain it in the stash list<br/>"
        "git stash apply<br/><br/>"
        "# Apply a specific stash entry from the list (index retrieved via list command)<br/>"
        "git stash apply stash@{1}</code>",
        styles['ManualCode']
    ))

    story.append(Paragraph("<b>8.4 Deleting Stash Entries</b>", styles['SecH2']))
    story.append(Paragraph(
        "Clean up the stash stack by deleting individual entries or clearing the entire list:",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># Remove a specific stash entry by its index<br/>"
        "git stash drop stash@{0}<br/><br/>"
        "# Remove all stashed entries from the stack repository<br/>"
        "git stash clear</code>",
        styles['ManualCode']
    ))

    story.append(PageBreak())

    # ==========================================
    # PAGE 8: STEP 8 (HISTORY / LOGS / RESET / REVERT)
    # ==========================================
    story.append(Paragraph("9. STEP 8: HISTORY, LOGS &amp; REVERSIONS", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "Git provides tools to explore history logs, compare different version states, "
        "and revert commits when errors are introduced.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>9.1 Exploring Commit History Logs</b>", styles['SecH2']))
    story.append(Paragraph(
        "<code># Show full commit history logs with author, date, and commit hash<br/>"
        "git log<br/><br/>"
        "# Show history in a condensed, single-line format<br/>"
        "git log --oneline<br/><br/>"
        "# Show the last N commits in the repository<br/>"
        "git log -n 5<br/><br/>"
        "# Visualise branches and merges in a graph tree layout<br/>"
        "git log --graph --oneline --all</code>",
        styles['ManualCode']
    ))

    story.append(Paragraph("<b>9.2 Reverting Commits (Safe Reversion)</b>", styles['SecH2']))
    story.append(Paragraph(
        "Reverting creates a new commit that records the exact opposite changes of a specified past commit. "
        "This is the safest method to undo commits on public shared branches:",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># Revert a specific commit by passing its SHA hash<br/>"
        "git revert a1b2c3d</code>",
        styles['ManualCode']
    ))

    story.append(Paragraph("<b>9.3 Resetting Commits (Rewriting Local History)</b>", styles['SecH2']))
    story.append(Paragraph(
        "Resetting moves the current branch pointer back to a previous commit. "
        "<b>WARNING:</b> This rewrites history and should only be used on private, local branches.",
        styles['ManualBody']
    ))
    story.append(Paragraph(
        "<code># Soft Reset: Undo commits, but keep files modified in Staging area<br/>"
        "git reset --soft HEAD~1<br/><br/>"
        "# Mixed Reset (Default): Undo commits &amp; unstage files. Keep changes in working dir<br/>"
        "git reset HEAD~1<br/><br/>"
        "# Hard Reset: Undo commits, discard staging and working modifications! (Destructive)<br/>"
        "git reset --hard HEAD~1</code>",
        styles['ManualCode']
    ))
    story.append(Spacer(1, 10))

    # Summary table
    summary_data = [
        [Paragraph("<b>Quick command guide reference card</b>", styles['DocMetaLabel']), Paragraph("<b>Syntax / CLI Usage</b>", styles['DocMetaLabel'])],
        [Paragraph("Start Repository", styles['ManualBody']), Paragraph("<code>git init</code> &nbsp;|&nbsp; <code>git clone [url]</code>", styles['ManualCode'])],
        [Paragraph("Stage / Commit", styles['ManualBody']), Paragraph("<code>git add .</code> &nbsp;|&nbsp; <code>git commit -m \"message\"</code>", styles['ManualCode'])],
        [Paragraph("Synchronize", styles['ManualBody']), Paragraph("<code>git pull origin [branch]</code> &nbsp;|&nbsp; <code>git push origin [branch]</code>", styles['ManualCode'])],
        [Paragraph("Branch &amp; checkout", styles['ManualBody']), Paragraph("<code>git checkout -b [name]</code> &nbsp;|&nbsp; <code>git checkout [name]</code>", styles['ManualCode'])],
        [Paragraph("History / Compare", styles['ManualBody']), Paragraph("<code>git status</code> &nbsp;|&nbsp; <code>git diff</code> &nbsp;|&nbsp; <code>git log --oneline</code>", styles['ManualCode'])],
        [Paragraph("Stash Changes", styles['ManualBody']), Paragraph("<code>git stash</code> &nbsp;|&nbsp; <code>git stash pop</code> &nbsp;|&nbsp; <code>git stash list</code>", styles['ManualCode'])],
    ]
    summary_table = Table(summary_data, colWidths=[174, 330])
    summary_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), c_light_bg),
        ('GRID', (0,0), (-1,-1), 0.5, c_border),
        ('PADDING', (0,0), (-1,-1), 4),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
    ]))
    story.append(summary_table)

    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"Successfully generated {filename}")


if __name__ == "__main__":
    build_pdf()
