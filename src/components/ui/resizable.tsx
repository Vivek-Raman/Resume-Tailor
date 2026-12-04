"use client";

import { GripVertical } from "lucide-react";
import type { ComponentProps } from "react";
import * as ResizablePrimitive from "react-resizable-panels";

import { cn } from "@/lib/utils";

type ResizablePanelGroupProps = Omit<
  ComponentProps<typeof ResizablePrimitive.Group>,
  "orientation"
> & {
  direction?: "horizontal" | "vertical";
};

const ResizablePanelGroup = ({
  direction = "horizontal",
  className,
  ...props
}: ResizablePanelGroupProps) => (
  <ResizablePrimitive.Group
    orientation={direction}
    data-direction={direction}
    className={cn("group/resize", className)}
    {...props}
  />
);

const ResizablePanel = ResizablePrimitive.Panel;

const ResizableHandle = ({
  withHandle,
  className,
  ...props
}: ComponentProps<typeof ResizablePrimitive.Separator> & {
  withHandle?: boolean;
}) => (
  <ResizablePrimitive.Separator
    className={cn(
      "relative flex w-px items-center justify-center bg-border after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1 group-data-[direction=vertical]/resize:h-px group-data-[direction=vertical]/resize:w-full group-data-[direction=vertical]/resize:after:inset-x-0 group-data-[direction=vertical]/resize:after:inset-y-auto group-data-[direction=vertical]/resize:after:left-0 group-data-[direction=vertical]/resize:after:h-1 group-data-[direction=vertical]/resize:after:w-full group-data-[direction=vertical]/resize:after:translate-x-0 group-data-[direction=vertical]/resize:after:-translate-y-1/2",
      className,
    )}
    {...props}
  >
    {withHandle && (
      <div className="z-10 flex h-4 w-3 items-center justify-center rounded-sm border bg-border">
        <GripVertical className="h-2.5 w-2.5" />
      </div>
    )}
    </ResizablePrimitive.Separator>
);

export { ResizablePanelGroup, ResizablePanel, ResizableHandle };
