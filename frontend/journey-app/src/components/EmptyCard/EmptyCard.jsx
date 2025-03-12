import React from "react";

const EmptyCard = ({ imgSrc, message }) => {
  return (
    <div className="flex flex-col items-center justify-center mt-20">
      <img src={imgSrc} alt="No Notes" className="w-72" />

      <p className="w-1/2 text-base font-medium text-slate-700 dark:text-slate-300 text-center mt-6 leading-relaxed">
        {message}
      </p>
    </div>
  );
};

export default EmptyCard;
