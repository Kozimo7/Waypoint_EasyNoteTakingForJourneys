import React from "react";
import moment from "moment";
import { MdOutlinePushPin } from "react-icons/md";
import { MdCreate, MdDelete, MdTag } from "react-icons/md";

const NoteCard = ({
  title,
  date,
  content,
  tags,
  isPinned,
  onEdit,
  onDelete,
  onPinNote,
  onTagClick,
}) => {
  return (
    <div className="border rounded p-5 bg-white dark:bg-slate-800 dark:border-slate-700 hover:shadow-xl transition-all ease-in-out">
      <div className="flex items-center justify-between">
        <div>
          <h6 className="text-base font-medium dark:text-white">{title}</h6>
          <span className="text-sm text-slate-500 dark:text-slate-400">
            {moment(date).format('Do MMMM YYYY')}
          </span>
        </div>

        <MdOutlinePushPin
          className={`text-xl icon-btn ${isPinned ? "text-primary dark:text-primary" : "text-slate-300 dark:text-slate-600"}`}
          onClick={onPinNote}
        />
      </div>

      <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 line-clamp-2">
        {content?.slice(0, 75)}
      </p>

      <div className="flex items-center justify-between mt-3">
        <div className="flex flex-wrap gap-1">
          {tags.map((tag, index) => (
            <span 
              key={index}
              onClick={() => onTagClick && onTagClick(tag)}
              className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-1 rounded cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 flex items-center"
            >
              <MdTag className="mr-1" /> {tag}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <MdCreate
            className="text-xl icon-btn hover:text-green-500 dark:hover:text-green-500"
            onClick={onEdit}
          />
          <MdDelete
            className="text-xl icon-btn hover:text-red-500 dark:hover:text-red-500"
            onClick={onDelete}
          />
        </div>
      </div>
    </div>
  );
};

export default NoteCard;
