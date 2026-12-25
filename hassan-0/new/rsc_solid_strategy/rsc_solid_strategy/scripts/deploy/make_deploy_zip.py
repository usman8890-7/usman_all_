import os
import zipfile

def find_project_root():
    current = os.path.abspath(os.path.dirname(__file__))
    while current != os.path.dirname(current):
        if os.path.exists(os.path.join(current, 'dashboard')) or os.path.exists(os.path.join(current, '.git')):
            return current
        current = os.path.dirname(current)
    return os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))

def create_zip():
    project_root = find_project_root()
    zip_filename = os.path.join(project_root, "deploy.zip")
    
    # Directories we don't need to upload to the server
    exclude_dirs = {
        ".venv", "node_modules", ".next", ".git", "__pycache__", 
        "venv", ".gemini", "reports", "trade_data", "data"
    }
    # Files we don't need to upload
    exclude_files = {"deploy.zip", "vps_key.pem", "smc_trading.db"}
    
    print(f"Creating clean deploy.zip at {project_root}...")
    count = 0
    with zipfile.ZipFile(zip_filename, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(project_root):
            # Modify dirs in-place to skip excluded directories
            dirs[:] = [d for d in dirs if d not in exclude_dirs]
            
            for file in files:
                if file in exclude_files or file.endswith('.pyc') or file.endswith('.log') \
                        or file.endswith('.db') or file.endswith('.db-shm') \
                        or file.endswith('.db-wal') or file.endswith('.db-journal'):
                    continue
                file_path = os.path.join(root, file)
                arcname = os.path.relpath(file_path, project_root)
                zipf.write(file_path, arcname)
                count += 1
                
    print(f"deploy.zip created successfully with {count} files!")

if __name__ == "__main__":
    create_zip()
