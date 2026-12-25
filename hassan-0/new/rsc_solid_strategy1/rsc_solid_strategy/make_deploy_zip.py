import os
import zipfile

def create_zip():
    zip_filename = "deploy.zip"
    # Directories we don't need to upload to the server
    exclude_dirs = {
        ".venv", "node_modules", ".next", ".git", "__pycache__", 
        "venv", ".gemini", "reports", "trade_data", "data"
    }
    # Files we don't need to upload
    exclude_files = {zip_filename, "vps_key.pem", "smc_trading.db"}
    
    print("Creating clean deploy.zip...")
    count = 0
    with zipfile.ZipFile(zip_filename, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk('.'):
            # Modify dirs in-place to skip excluded directories
            dirs[:] = [d for d in dirs if d not in exclude_dirs]
            
            for file in files:
                if file in exclude_files or file.endswith('.pyc') or file.endswith('.log') \
                        or file.endswith('.db') or file.endswith('.db-shm') \
                        or file.endswith('.db-wal') or file.endswith('.db-journal'):
                    continue
                file_path = os.path.join(root, file)
                arcname = os.path.relpath(file_path, '.')
                zipf.write(file_path, arcname)
                count += 1
                
    print(f"deploy.zip created successfully with {count} files!")

if __name__ == "__main__":
    create_zip()
