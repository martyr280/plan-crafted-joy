import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type Option = { value: string; label: string };

export function MultiSelectFilter({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const id = useId();
  const toggle = (v: string) =>
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div className="min-w-0 flex-1 basis-40">
      <span className="text-xs text-muted-foreground block mb-1" id={`${id}-l`}>
        {label}
      </span>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="w-full justify-between font-normal"
            aria-labelledby={`${id}-l`}
          >
            <span className="truncate">
              {value.length === 0 ? "All" : `${value.length} selected`}
            </span>
            <ChevronDown className="w-4 h-4 shrink-0 opacity-60" aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 max-w-[90vw] p-2" align="start">
          <div className="flex justify-between items-center px-1 pb-2">
            <span className="text-xs text-muted-foreground">{label}</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2"
              onClick={() => onChange([])}
              disabled={value.length === 0}
            >
              Clear
            </Button>
          </div>
          <ul className="max-h-64 overflow-y-auto space-y-0.5">
            {options.map((o) => {
              const cid = `${id}-${o.value}`;
              return (
                <li
                  key={o.value}
                  className="flex items-center gap-2 rounded px-1 py-1 hover:bg-muted"
                >
                  <Checkbox
                    id={cid}
                    checked={value.includes(o.value)}
                    onCheckedChange={() => toggle(o.value)}
                  />
                  <label htmlFor={cid} className="text-sm flex-1 cursor-pointer break-words">
                    {o.label}
                  </label>
                </li>
              );
            })}
            {options.length === 0 && (
              <li className="text-sm text-muted-foreground px-1 py-1">No options</li>
            )}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}
