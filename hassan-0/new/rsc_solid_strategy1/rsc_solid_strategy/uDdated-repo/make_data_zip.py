import os
import zipfile
import sys

def main():
    zip_filename = "data_upload.zip"
    data_dir = "data"
    
    if not os.path.exists(data_dir):
        print(f"[!] Error: {data_dir} directory does not exist locally.")
        sys.exit(1)
        
    print(f"Creating {zip_filename} from {data_dir} folder...")
    
    count = 0
    with zipfile.ZipFile(zip_filename, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(data_dir):
            for file in files:
                # Only include pickle, json, and csv cache files
                if file.endswith('.pkl') or file.endswith('.json') or file.endswith('.csv'):
                    file_path = os.path.join(root, file)
                    arcname = os.path.relpath(file_path, '.')
                    zipf.write(file_path, arcname)
                    count += 1
                    if count % 200 == 0:
                        print(f"  Processed {count} files...")
                        
    print(f"Successfully zipped {count} cache files into {zip_filename}!")

if __name__ == "__main__":
    main()
