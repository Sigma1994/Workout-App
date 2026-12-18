import {
  AlertTriangle,
  Beef,
  Citrus,
  Droplets,
  Flame,
  Leaf,
  Nut,
  Wheat,
} from "lucide-react";
import { FoodCategory } from "../types";

interface CategoryIconProps {
  category: FoodCategory;
  foodId?: string;
  className?: string;
}

export function CategoryIcon({ category, foodId, className = "w-4 h-4" }: CategoryIconProps) {
  if (foodId === "recomp_5_spice" || foodId?.startsWith("spice_")) {
    return <Flame className={`${className} text-[#F59E0B]`} aria-hidden="true" />;
  }
  switch (category) {
    case "Kenyan Greens":
      return <Leaf className={`${className} text-[#10B981]`} aria-hidden="true" />;
    case "Proteins & Organs":
      return <Beef className={`${className} text-rose-500 dark:text-rose-400`} aria-hidden="true" />;
    case "Fats, Coconut & Spices":
      return <Droplets className={`${className} text-[#F59E0B]`} aria-hidden="true" />;
    case "Dairy, Nuts & Seeds":
      return <Nut className={`${className} text-amber-600 dark:text-amber-300`} aria-hidden="true" />;
    case "Healthy Carbs & Starches":
      return <Wheat className={`${className} text-amber-500`} aria-hidden="true" />;
    case "Vitamin C Fruits":
      return <Citrus className={`${className} text-lime-600 dark:text-lime-400`} aria-hidden="true" />;
    case "Alert Reference":
      return <AlertTriangle className={`${className} text-[#EF4444]`} aria-hidden="true" />;
    default:
      return <Leaf className={`${className} text-[#10B981]`} aria-hidden="true" />;
  }
}
