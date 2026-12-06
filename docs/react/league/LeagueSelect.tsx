import { useLayoutEffect, useRef, type ComponentProps } from "react";

/** Keep keyboard focus on a native select when league data or its selected roster changes. */
export function LeagueSelect({
  selectedValue,
  children,
  ...props
}: Omit<ComponentProps<"select">, "value" | "defaultValue" | "ref"> & { selectedValue: string | number }) {
  const field = useRef<HTMLSelectElement>(null);
  useLayoutEffect(() => {
    if (field.current) field.current.value = String(selectedValue);
  }, [selectedValue, children]);
  return (
    <select {...props} ref={field} defaultValue={selectedValue}>
      {children}
    </select>
  );
}
