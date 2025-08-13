import React from "react";

const ConfirmationModal = ({ isOpen, onClose, onConfirm, title, message }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-lg w-full max-w-sm sm:max-w-md p-4 sm:p-6 shadow-lg">
        <h2 className="text-lg sm:text-xl font-medium mb-3 sm:mb-4 dark:text-white">{title}</h2>
        <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base mb-4 sm:mb-6">{message}</p>
        
        <div className="flex flex-col sm:flex-row justify-end gap-2 sm:gap-3">
          <button 
            onClick={onClose}
            className="px-4 py-2.5 sm:py-2 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors text-sm sm:text-base order-2 sm:order-1"
          >
            Cancel
          </button>
          <button 
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="px-4 py-2.5 sm:py-2 bg-red-500 text-white rounded hover:bg-red-600 transition-colors text-sm sm:text-base order-1 sm:order-2"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;