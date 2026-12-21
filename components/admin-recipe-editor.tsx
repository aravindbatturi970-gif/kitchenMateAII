"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus } from "lucide-react";
import { saveRecipeAction } from "@/app/actions/admin";
import { FormMessage, SubmitButton } from "@/components/ui";
import { COST_BANDS, CUISINES, DIFFICULTIES, MEAL_TYPES } from "@/lib/constants";
import { RECIPE_IMAGE_MAX_BYTES, RECIPE_IMAGE_TYPES } from "@/lib/recipe-image";

export type AdminRecipe = {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  cuisine: string;
  dietary: string;
  mealTypes: string[];
  prepMinutes: number;
  cookMinutes: number;
  difficulty: string;
  servings: number;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fibre: number | null;
  allergens: string[];
  tips: string[];
  substitutions: string[];
  costBand: string;
  estCost: number | null;
  isPublished: number;
  ingredientsText: string;
  stepsText: string;
};

const DIETS = ["vegetarian", "vegan", "eggetarian", "non-vegetarian"];

/** Resize and re-encode a large photo in the browser so it fits the upload limit. */
async function prepareImage(file: File): Promise<File> {
  if (file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= 600 * 1024) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) {
      bitmap.close();
      return file;
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    bitmap.close();
    if (!blob) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export function AdminRecipeEditor({ recipe, onDone }: { recipe: AdminRecipe | null; onDone: () => void }) {
  const router = useRouter();
  const [state, formAction] = useActionState(saveRecipeAction, null);
  const [preview, setPreview] = useState(recipe?.image ?? "");
  const [fileNote, setFileNote] = useState("");

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const original = input.files?.[0];
    setFileNote("");
    if (!original) {
      setPreview(recipe?.image ?? "");
      return;
    }
    if (!(RECIPE_IMAGE_TYPES as readonly string[]).includes(original.type)) {
      input.value = "";
      setFileNote("Use a JPG, PNG, WebP or GIF image.");
      return;
    }
    const prepared = await prepareImage(original);
    if (prepared.size > RECIPE_IMAGE_MAX_BYTES) {
      input.value = "";
      setFileNote("This image is larger than 2 MB even after resizing. Choose a smaller image.");
      return;
    }
    if (prepared !== original) {
      try {
        const transfer = new DataTransfer();
        transfer.items.add(prepared);
        input.files = transfer.files;
      } catch {
        input.value = "";
        setFileNote("This browser could not prepare the image. Choose a smaller image.");
        return;
      }
    }
    setPreview(URL.createObjectURL(prepared));
    setFileNote(`Selected ${prepared.name} (${Math.max(1, Math.round(prepared.size / 1024))} KB). It saves with the recipe.`);
  }

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      const timer = setTimeout(onDone, 700);
      return () => clearTimeout(timer);
    }
  }, [state, router, onDone]);

  return (
    <form action={formAction} className="space-y-4">
      {recipe && <input type="hidden" name="id" value={recipe.id} />}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="recipe-name">
            Recipe name
          </label>
          <input id="recipe-name" name="name" className="input" required minLength={3} defaultValue={recipe?.name ?? ""} />
        </div>
        <div>
          <label className="label" htmlFor="recipe-image">
            Image path or URL (optional)
          </label>
          <input
            id="recipe-image"
            name="image"
            className="input"
            defaultValue={recipe?.image ?? ""}
            placeholder="/images/recipes/name.jpg"
            aria-describedby="recipe-image-help"
          />
          <p id="recipe-image-help" className="mt-1 text-xs text-muted">
            Upload a photo below, or keep a file under /images/. An uploaded photo is used first.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface-2 p-3">
        <label className="label" htmlFor="recipe-image-file">
          Upload recipe image
        </label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview || "/images/hero-kitchen.jpg"}
            alt="Recipe image preview"
            className="h-24 w-full rounded-lg object-cover sm:h-20 sm:w-28"
          />
          <div className="flex-1">
            <input
              id="recipe-image-file"
              name="imageFile"
              type="file"
              accept={RECIPE_IMAGE_TYPES.join(",")}
              onChange={onFileChange}
              className="block w-full text-xs text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-card file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink hover:file:border-brand"
            />
            <p className="mt-1 text-xs text-muted">JPG, PNG, WebP or GIF, up to 2 MB. Large photos are resized in your browser.</p>
            {fileNote && (
              <p className="mt-1 flex items-center gap-1 text-xs text-muted" role="status">
                <ImagePlus size={13} aria-hidden /> {fileNote}
              </p>
            )}
          </div>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="recipe-description">
          Description
        </label>
        <textarea
          id="recipe-description"
          name="description"
          rows={2}
          className="textarea"
          required
          minLength={10}
          defaultValue={recipe?.description ?? ""}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className="label" htmlFor="recipe-cuisine">
            Cuisine
          </label>
          <select id="recipe-cuisine" name="cuisine" className="select" defaultValue={recipe?.cuisine ?? "Indian"}>
            {[...new Set([...CUISINES, "North Indian", "South Indian"])].map((cuisine) => (
              <option key={cuisine} value={cuisine}>
                {cuisine}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-dietary">
            Dietary
          </label>
          <select id="recipe-dietary" name="dietary" className="select" defaultValue={recipe?.dietary ?? "vegetarian"}>
            {DIETS.map((diet) => (
              <option key={diet} value={diet}>
                {diet}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-difficulty">
            Difficulty
          </label>
          <select id="recipe-difficulty" name="difficulty" className="select" defaultValue={recipe?.difficulty ?? "easy"}>
            {DIFFICULTIES.map((difficulty) => (
              <option key={difficulty} value={difficulty}>
                {difficulty}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-servings">
            Servings
          </label>
          <input
            id="recipe-servings"
            name="servings"
            type="number"
            min="1"
            max="30"
            className="input"
            defaultValue={recipe?.servings ?? 2}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className="label" htmlFor="recipe-prep">
            Prep (min)
          </label>
          <input id="recipe-prep" name="prepMinutes" type="number" min="0" max="600" className="input" defaultValue={recipe?.prepMinutes ?? 10} />
        </div>
        <div>
          <label className="label" htmlFor="recipe-cook">
            Cook (min)
          </label>
          <input id="recipe-cook" name="cookMinutes" type="number" min="0" max="600" className="input" defaultValue={recipe?.cookMinutes ?? 20} />
        </div>
        <div>
          <label className="label" htmlFor="recipe-cost">
            Cost band
          </label>
          <select id="recipe-cost" name="costBand" className="select" defaultValue={recipe?.costBand ?? "moderate"}>
            {COST_BANDS.map((band) => (
              <option key={band.value} value={band.value}>
                {band.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-estcost">
            Est. cost / serving
          </label>
          <input id="recipe-estcost" name="estCost" type="number" min="0" step="1" className="input" defaultValue={recipe?.estCost ?? ""} />
        </div>
      </div>

      <fieldset>
        <legend className="label">Food category (meal types)</legend>
        <div className="flex flex-wrap gap-2">
          {MEAL_TYPES.map((meal) => (
            <label key={meal.value} className="flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2 py-1.5 text-xs">
              <input
                type="checkbox"
                name="mealTypes"
                value={meal.value}
                defaultChecked={recipe?.mealTypes.includes(meal.value) ?? meal.value === "dinner"}
                className="h-3.5 w-3.5 accent-[var(--brand)]"
              />
              {meal.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {[
          { name: "calories", label: "Calories", value: recipe?.calories },
          { name: "protein", label: "Protein (g)", value: recipe?.protein },
          { name: "carbs", label: "Carbs (g)", value: recipe?.carbs },
          { name: "fat", label: "Fat (g)", value: recipe?.fat },
          { name: "fibre", label: "Fibre (g)", value: recipe?.fibre },
        ].map((field) => (
          <div key={field.name}>
            <label className="label" htmlFor={`recipe-${field.name}`}>
              {field.label}
            </label>
            <input
              id={`recipe-${field.name}`}
              name={field.name}
              type="number"
              min="0"
              step="0.1"
              className="input"
              defaultValue={field.value ?? ""}
            />
          </div>
        ))}
      </div>

      <div>
        <label className="label" htmlFor="recipe-allergens">
          Allergens (comma separated)
        </label>
        <input
          id="recipe-allergens"
          name="allergens"
          className="input"
          defaultValue={recipe?.allergens.join(", ") ?? ""}
          placeholder="milk, wheat, peanuts"
        />
      </div>

      <div>
        <label className="label" htmlFor="recipe-ingredients">
          Ingredients — one per line: name | quantity | unit | optional | note
        </label>
        <textarea
          id="recipe-ingredients"
          name="ingredients"
          rows={6}
          className="textarea font-mono text-xs"
          required
          defaultValue={recipe?.ingredientsText ?? ""}
          placeholder={"Paneer | 400 | g\nTomato | 5 | piece\nSalt | 1 | tsp"}
        />
      </div>

      <div>
        <label className="label" htmlFor="recipe-steps">
          Steps — one per line: instruction | timer minutes
        </label>
        <textarea
          id="recipe-steps"
          name="steps"
          rows={6}
          className="textarea font-mono text-xs"
          required
          defaultValue={recipe?.stepsText ?? ""}
          placeholder={"Heat the pan with oil. | 2\nAdd tomatoes and simmer. | 8"}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="recipe-tips">
            Cooking tips (one per line)
          </label>
          <textarea id="recipe-tips" name="tips" rows={3} className="textarea text-xs" defaultValue={recipe?.tips.join("\n") ?? ""} />
        </div>
        <div>
          <label className="label" htmlFor="recipe-subs">
            Substitutions: from -&gt; to | note
          </label>
          <textarea
            id="recipe-subs"
            name="substitutions"
            rows={3}
            className="textarea text-xs"
            defaultValue={recipe?.substitutions.join("\n") ?? ""}
            placeholder="paneer -> tofu | Use firm tofu for a vegan version."
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isPublished" defaultChecked={(recipe?.isPublished ?? 1) === 1} className="h-4 w-4 accent-[var(--brand)]" />
        Published (visible in the recipe library)
      </label>

      <FormMessage state={state} />
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-outline" onClick={onDone}>
          Cancel
        </button>
        <SubmitButton>{recipe ? "Save recipe" : "Create recipe"}</SubmitButton>
      </div>
    </form>
  );
}
