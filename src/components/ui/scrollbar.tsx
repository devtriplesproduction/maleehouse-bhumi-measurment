import * as React from "react";
import { cn } from "@/lib/utils";

export type ScrollbarVariant = "thin" | "custom" | "hidden";

export interface ScrollbarProps extends React.HTMLAttributes<HTMLElement> {
  /** HTML element to render for semantic containers like nav or div. */
  as?: "div" | "nav" | "section" | "aside";
  /** Visual style backed by globals.css scrollbar utilities. */
  variant?: ScrollbarVariant;
  /** Scroll axis. */
  orientation?: "vertical" | "horizontal" | "both";
}

const VARIANT_CLASSES: Record<ScrollbarVariant, string> = {
  thin: "thin-scrollbar",
  custom: "custom-scrollbar",
  hidden: "scrollbar-hide",
};

const ORIENTATION_CLASSES: Record<NonNullable<ScrollbarProps["orientation"]>, string> = {
  vertical: "overflow-y-auto overflow-x-hidden",
  horizontal: "overflow-x-auto overflow-y-hidden",
  both: "overflow-auto",
};

/**
 * Reusable scrollable container using the app's sleek rounded scrollbar styles.
 */
export const Scrollbar = React.forwardRef<HTMLElement, ScrollbarProps>(
  ({ as: Tag = "div", variant = "custom", orientation = "vertical", className, children, ...props }, ref) => {
    const Component = Tag as React.ElementType;
    return (
      <Component
        ref={ref}
        className={cn(ORIENTATION_CLASSES[orientation], VARIANT_CLASSES[variant], className)}
        {...props}
      >
        {children}
      </Component>
    );
  }
);
Scrollbar.displayName = "Scrollbar";
