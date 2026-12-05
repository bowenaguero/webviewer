'use client';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { AlertTriangle } from 'lucide-react';
import { FaQuestionCircle } from 'react-icons/fa';
import {
  HELP_FILE_NOTE,
  HELP_FILES,
  HELP_LABELING,
  HELP_STEPS,
  UPLOAD_WARNINGS,
} from './config';

export default function HelpMenu() {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Help"
              className="size-[30px] text-muted-foreground hover:bg-transparent hover:text-foreground"
            >
              <FaQuestionCircle className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">Help</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-80 sm:w-96 p-0">
        <div className="px-4 py-3">
          <p className="text-sm text-gray-400">
            Parsed in this browser. The file is not uploaded.
          </p>
        </div>

        <DropdownMenuSeparator />

        <div className="px-4 py-3">
          <p className="text-sm font-medium text-gray-300 mb-3">Steps</p>
          <div className="space-y-3">
            {HELP_STEPS.map((step) => (
              <div key={step.label} className="flex items-start gap-3">
                <div className="flex items-center justify-center w-7 h-7 rounded-full bg-gray-800 shrink-0">
                  <step.icon className="size-3.5 text-gray-400" aria-hidden="true" />
                </div>
                <div className="min-w-0 pt-0.5">
                  <span className="text-sm font-medium text-gray-200">
                    {step.label}
                  </span>
                  <span className="text-sm text-gray-500 ml-1.5">
                    {step.desc}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <DropdownMenuSeparator />

        <div className="px-4 py-3">
          <p className="text-sm font-medium text-gray-300 mb-3">Files</p>
          <div className="space-y-2">
            {HELP_FILES.map((item) => (
              <div
                key={item.file}
                className="flex items-baseline justify-between gap-3"
              >
                <span className="text-xs text-gray-400 min-w-0">{item.browsers}</span>
                <span className="text-xs text-gray-200 shrink-0 whitespace-nowrap" translate="no">
                  {item.file}
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-3">{HELP_FILE_NOTE}</p>
          <p className="text-xs text-gray-500 mt-2">{HELP_LABELING}</p>
        </div>

        <DropdownMenuSeparator />

        <div className="px-4 py-3 space-y-2">
          <p className="text-sm font-medium text-gray-300">Search</p>
          <p className="text-xs text-gray-400 leading-5">
            Search is literal until Regex is on. A field narrows one column:
            host, apex, url, title, type, ext, or referrer. Quote a phrase, and
            put a minus before a field to exclude it. host:example.com ext:zip
            -type:Visit
          </p>
          <p className="text-xs text-gray-500 leading-5">
            Press / to focus search, ] and [ for the next and previous page, and
            Escape to clear filters.
          </p>
        </div>

        <DropdownMenuSeparator />

        <div className="px-4 py-3 space-y-2">
          {UPLOAD_WARNINGS.map((warning) => (
            <div key={warning} className="flex items-start gap-2.5">
              <AlertTriangle className="size-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="text-xs text-gray-400">{warning}</span>
            </div>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
