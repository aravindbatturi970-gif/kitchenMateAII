"use client";

export function SortSelect({ defaultValue }: { defaultValue: string }) {
  return (
    <select
      id="recipe-sort"
      name="sort"
      defaultValue={defaultValue}
      className="select py-1.5 text-xs"
      onChange={(event) => {
        event.currentTarget.form?.requestSubmit();
      }}
    >
      <option value="match">Best match first</option>
      <option value="time">Quickest first</option>
      <option value="calories">Lowest calories</option>
      <option value="name">Alphabetical</option>
    </select>
  );
}
