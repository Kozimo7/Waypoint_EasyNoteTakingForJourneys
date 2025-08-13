import React from "react";

const EmptyCard = ({ imgSrc, message }) => {
  return (
    <div className="flex flex-col items-center justify-center mt-8 sm:mt-12 lg:mt-20 px-4">
      <img src={imgSrc} alt="No Notes" className="w-24 sm:w-32 lg:w-40" />

      <p className="w-full sm:w-3/4 lg:w-1/2 max-w-md text-sm sm:text-base font-medium text-slate-700 dark:text-slate-300 text-center mt-4 sm:mt-6 leading-relaxed">
        {message}
      </p>
    </div>
  );
};

export default EmptyCard;
