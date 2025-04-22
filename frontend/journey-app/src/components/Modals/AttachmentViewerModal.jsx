import React, { useState, useEffect, useRef } from 'react';
import { IoClose } from 'react-icons/io5';
import { BASE_URL } from '../../utils/constants'; // Assuming you have BASE_URL defined

const AttachmentViewerModal = ({ isOpen, onClose, attachment }) => {
  const [fileUrl, setFileUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const modalRef = useRef(null);

  useEffect(() => {
    if (isOpen && attachment) {
      setIsLoading(true);
      setError(null);
      setFileUrl(null); // Reset previous file

      if (attachment.fileUrl) {
        // This is a pending local attachment with a direct URL
        setFileUrl(attachment.fileUrl);
        setIsLoading(false);
      } else if (attachment.fileId) {
        // This is an existing attachment in the database
        const url = `${BASE_URL}/files/${attachment.fileId}`;
        setFileUrl(url);
        setIsLoading(false);
      } else {
        setError("Invalid attachment data");
        setIsLoading(false);
      }

      // Cleanup function for blob URL remains the same
      return () => {
        if (fileUrl && fileUrl.startsWith('blob:')) {
          URL.revokeObjectURL(fileUrl);
        }
      };
    } else {
      // Reset state when closed or no attachment
      setFileUrl(null);
      setIsLoading(false);
      setError(null);
    }
  }, [isOpen, attachment]);

  // Click outside handler
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !attachment) return null;

  const isImage = attachment.contentType?.startsWith('image/');
  const isPdf = attachment.contentType === 'application/pdf';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black bg-opacity-60 p-4">
      <div
        ref={modalRef}
        className={`bg-white dark:bg-slate-800 rounded-lg flex flex-col overflow-hidden ${
          isPdf 
            ? 'w-[90vw] h-[90vh] max-w-[1200px]' // Larger size for PDFs
            : 'w-full max-w-3xl max-h-[90vh]'    // Original size for other files
        }`}
      >
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b dark:border-slate-700 flex-shrink-0">
          <h2 className="text-lg font-medium dark:text-white truncate pr-4" title={attachment.filename}>
            {attachment.filename}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <IoClose size={24} />
          </button>
        </div>

        {/* Content */}
        <div className={`p-4 flex-grow overflow-auto flex items-center justify-center ${
          isPdf ? 'h-full' : ''
        }`}>
          {isLoading && (
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
          )}
          {error && <p className="text-red-500 dark:text-red-400">{error}</p>}
          {!isLoading && !error && fileUrl && (
            <>
              {isImage && (
                <img
                  src={fileUrl}
                  alt={attachment.filename}
                  className="max-w-full max-h-full object-contain"
                />
              )}
              {isPdf && (
                <iframe
                  src={fileUrl}
                  type="application/pdf"
                  className="w-full h-full border-0"
                  title={attachment.filename}
                >
                  <p className="dark:text-white">Your browser does not support embedded PDFs. You can <a href={fileUrl} download={attachment.filename} className="text-primary underline">download the PDF</a> instead.</p>
                </iframe>
              )}
              {!isImage && !isPdf && (
                 <div className="text-center dark:text-white">
                    <p>Preview not available for this file type.</p>
                    <a
                        href={fileUrl}
                        download={attachment.filename}
                        className="mt-4 inline-block px-4 py-2 bg-primary text-white font-medium rounded-md hover:bg-blue-600 transition-colors"
                    >
                        Download File
                    </a>
                 </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default AttachmentViewerModal;