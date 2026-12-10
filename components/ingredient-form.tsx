"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { addIngredientAction, updateIngredientAction } from "@/app/actions/inventory";
import { FormMessage, SubmitButton } from "@/components/ui";
import { STORAGE_LOCATIONS, UNIT_OPTIONS } from "@/lib/constants";

export type EditableIngredient = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  purchase_date: string | null;
  expiry_date: string | null;
  location: string | null;
  notes: string | null;
};

export function IngredientForm({
  item,
  categories,
  onSaved,
}: {
  item?: EditableIngredient | null;
  categories: Array<{ slug: string; name: string; icon: string }>;
  onSaved: () => void;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(
    item ? updateIngredientAction : addIngredientAction,
    null,
  );

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      onSaved();
    }
  }, [state, router, onSaved]);

  return (
    <form action={formAction} className="space-y-4">
      {item && <input type="hidden" name="id" value={item.id} />}

      <div>
        <label className="label" htmlFor="ingredient-name">
          Ingredient name
        </label>
        <input
          id="ingredient-name"
          name="name"
          className="input"
          required
          minLength={2}
          defaultValue={item?.name ?? ""}
          placeholder="e.g. Tomatoes, paneer, basmati rice"
          autoComplete="off"
          list="ingredient-suggestions"
        />
        <datalist id="ingredient-suggestions">
          {["Onion", "Tomato", "Potato", "Garlic", "Ginger", "Paneer", "Rice", "Toor dal", "Egg", "Chicken", "Milk", "Yogurt", "Spinach"].map(
            (name) => (
              <option key={name} value={name} />
            ),
          )}
        </datalist>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="ingredient-category">
            Category
          </label>
          <select
            id="ingredient-category"
            name="category"
            className="select"
            defaultValue={item?.category ?? "vegetables"}
          >
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.icon} {category.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ingredient-location">
            Storage location
          </label>
          <select id="ingredient-location" name="location" className="select" defaultValue={item?.location ?? "Pantry"}>
            <option value="">Not specified</option>
            {STORAGE_LOCATIONS.map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="ingredient-quantity">
            Quantity
          </label>
          <input
            id="ingredient-quantity"
            name="quantity"
            type="number"
            min="0.01"
            max="100000"
            step="0.01"
            required
            className="input"
            defaultValue={item?.quantity ?? 1}
          />
        </div>
        <div>
          <label className="label" htmlFor="ingredient-unit">
            Unit
          </label>
          <select id="ingredient-unit" name="unit" className="select" defaultValue={item?.unit ?? "piece"}>
            {UNIT_OPTIONS.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="ingredient-purchase">
            Purchase date <span className="normal-case">(optional)</span>
          </label>
          <input
            id="ingredient-purchase"
            name="purchaseDate"
            type="date"
            className="input"
            defaultValue={item?.purchase_date ?? ""}
          />
        </div>
        <div>
          <label className="label" htmlFor="ingredient-expiry">
            Expiry date <span className="normal-case">(optional)</span>
          </label>
          <input
            id="ingredient-expiry"
            name="expiryDate"
            type="date"
            className="input"
            defaultValue={item?.expiry_date ?? ""}
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="ingredient-notes">
          Notes <span className="normal-case">(optional)</span>
        </label>
        <textarea
          id="ingredient-notes"
          name="notes"
          rows={2}
          maxLength={300}
          className="textarea"
          defaultValue={item?.notes ?? ""}
          placeholder="e.g. half pack opened, local brand"
        />
      </div>

      <FormMessage state={state} />

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="btn btn-outline" onClick={onSaved}>
          Cancel
        </button>
        <SubmitButton>{item ? "Save changes" : "Add to kitchen"}</SubmitButton>
      </div>
    </form>
  );
}
