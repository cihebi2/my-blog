import type { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

type ProgressProps = HTMLAttributes<HTMLDivElement> & {
  value: number; // 0-100
  indicatorClassName?: string;
};

export function Progress({
  value,
  className,
  indicatorClassName,
  ...props
}: ProgressProps) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full bg-skin-card-muted",
        className
      )}
      {...props}
    >
      <div
        className={cn(
          "h-full rounded-full bg-accent transition-all duration-500",
          indicatorClassName
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

