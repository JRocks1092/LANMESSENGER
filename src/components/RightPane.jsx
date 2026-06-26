import React, { useCallback } from 'react';
import { X, File, Image as ImageIcon } from 'lucide-react';

export default function RightPane({ pendingFiles, setPendingFiles }) {
  const onDragOver = useCallback((e) => {
    e.preventDefault();
  }, []);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files).map(file => ({
      name: file.name,
      path: file.path, // available in electron
      type: file.type,
      size: file.size
    }));
    
    // Only add files that have paths (Electron environment)
    const validFiles = files.filter(f => f.path);
    if (validFiles.length > 0) {
      setPendingFiles(prev => [...prev, ...validFiles]);
    }
  }, [setPendingFiles]);

  const removeFile = (index) => {
    setPendingFiles(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="right-pane" onDragOver={onDragOver} onDrop={onDrop}>
      <div className="right-pane-header">
        Attachments
      </div>
      <div className="drop-zone">
        {pendingFiles.length === 0 ? (
          <div className="drop-placeholder">
            Drag and drop files here
          </div>
        ) : (
          <div className="file-list">
            {pendingFiles.map((file, i) => (
              <div key={i} className="file-item">
                {file.type.startsWith('image/') ? (
                  <ImageIcon size={20} className="file-icon" />
                ) : (
                  <File size={20} className="file-icon" />
                )}
                <div className="file-info">
                  <span className="file-name" title={file.name}>{file.name}</span>
                  <span className="file-size">{(file.size / 1024).toFixed(1)} KB</span>
                </div>
                <button className="remove-file-btn" onClick={() => removeFile(i)}>
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
