import React from "react";
import { clsx } from "clsx";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "destructive" | "info" | "outline" | "secondary";
}

export function Badge({ children, variant = "default", className, ...props }: BadgeProps) {
  const variants = {
    default: "bg-orange-50 text-[#F05023] border-orange-200/80 font-bold",
    secondary: "bg-slate-100 text-slate-700 border-slate-200 font-semibold",
    success: "bg-emerald-50 text-emerald-600 border-emerald-200/80 font-semibold",
    warning: "bg-orange-50 text-[#F05023] border-orange-200/80 font-semibold",
    destructive: "bg-rose-50 text-rose-600 border-rose-200/80 font-semibold",
    info: "bg-blue-50 text-blue-600 border-blue-200/80 font-semibold",
    outline: "bg-white text-slate-700 border-slate-200 font-semibold",
  };

  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs transition-colors",
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
