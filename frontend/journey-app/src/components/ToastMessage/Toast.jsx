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
      ? "bg-red-100 dark:bg-red-900/30"
      : "bg-slate-100 dark:bg-slate-700";

  return (
    <div
      className={`${bgColor} border dark:border-slate-600 shadow-lg rounded-md px-4 py-3 min-w-[300px] flex items-center justify-between transition-all`}
    >
      <div className="flex items-center gap-2">
        {getIcon()}
        <span className="text-slate-600 dark:text-white">{message}</span>
      </div>
      <button onClick={onClose}>
        <MdClose className="text-slate-400 dark:text-slate-500" />
      </button>
    </div>
  );
};

export default Toast;