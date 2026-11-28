import React, { useEffect } from "react";
import {
  MdCheckCircle,
  MdError,
  MdClose,
  MdPushPin,
  MdCreate,
  MdDelete,
} from "react-icons/md";

const Toast = ({ isShown, message, type, onClose }) => {
  useEffect(() => {
    if (isShown) {
      const timeout = setTimeout(() => {
        onClose();
      }, 3000);

      return () => clearTimeout(timeout);
    }
  }, [isShown, onClose]);

  if (!isShown) return null;

  const getIcon = () => {
    switch (type) {
      case "add":
        return <MdCheckCircle className="text-xl text-green-500" />;
      case "edit":
        return <MdCreate className="text-xl text-blue-500" />;
      case "delete":
        return <MdDelete className="text-xl text-red-500" />;
      case "pin":
        return <MdPushPin className="text-xl text-amber-500" />;
      default:
        return <MdCheckCircle className="text-xl text-green-500" />;
    }
  };

  const bgColor =
    type === "delete"
      ? "bg-rose-50 dark:bg-rose-950/80 border-rose-200 dark:border-rose-800"
      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800";

  return (
    <div
      className={`${bgColor} border shadow-lg rounded-xl px-4 py-3 min-w-[280px] sm:min-w-[300px] flex items-center justify-between gap-3 transition-all`}
    >
      <div className="flex items-center gap-2.5">
        {getIcon()}
        <span className="text-sm font-medium text-slate-700 dark:text-slate-100">{message}</span>
      </div>
      <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
        <MdClose className="text-slate-400 dark:text-slate-500" />
      </button>
    </div>
  );
};

export default Toast;