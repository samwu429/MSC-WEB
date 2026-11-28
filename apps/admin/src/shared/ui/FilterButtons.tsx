/** One button of a list filter; an undefined value is the button that shows everything. */
/** 列表筛选中的一个按钮；值为 undefined 的按钮表示显示全部。 */
export interface FilterOption<T extends string> {
  value: T | undefined;
  label: string;
}

/**
 * A row of filter buttons with its label; the pressed one is the current filter. Shared by the event and application
 * lists.
 * 带标签的一排筛选按钮；按下的按钮即当前的筛选条件。活动列表与部门申请列表共用。
 */
export function FilterButtons<T extends string>(props: {
  label: string;
  value: T | undefined;
  options: readonly FilterOption<T>[];
  onChange: (value: T | undefined) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={props.label}>
      <span className="mr-1 text-xs font-semibold text-ink-muted">{props.label}</span>
      {props.options.map((option) => {
        const active = option.value === props.value;
        return (
          <button
            key={option.value ?? 'all'}
            type="button"
            aria-pressed={active}
            onClick={() => props.onChange(option.value)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold transition-colors ${
              active ? 'bg-brand-800 text-white' : 'border border-line-strong bg-white text-ink-soft hover:border-brand-700 hover:text-brand-800'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
