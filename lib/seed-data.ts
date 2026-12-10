import type { SeedRecipe } from "./seed-recipes";

export type SeedCategory = { slug: string; name: string; icon: string; sort: number };

export type SeedCatalogIngredient = {
  canonical: string;
  name: string;
  aliases?: string[];
  category: string;
  allergen?: string | null;
  staple?: boolean;
};

export const categories: SeedCategory[] = [
  { slug: "vegetables", name: "Vegetables", icon: "🥕", sort: 1 },
  { slug: "fruits", name: "Fruits", icon: "🍎", sort: 2 },
  { slug: "grains", name: "Grains", icon: "🌾", sort: 3 },
  { slug: "rice-cereals", name: "Rice & cereals", icon: "🍚", sort: 4 },
  { slug: "pulses-lentils", name: "Pulses & lentils", icon: "🫘", sort: 5 },
  { slug: "dairy", name: "Dairy products", icon: "🧈", sort: 6 },
  { slug: "eggs", name: "Eggs", icon: "🥚", sort: 7 },
  { slug: "meat-seafood", name: "Meat & seafood", icon: "🍗", sort: 8 },
  { slug: "spices", name: "Spices & seasonings", icon: "🌶️", sort: 9 },
  { slug: "oils-sauces", name: "Oils & sauces", icon: "🫙", sort: 10 },
  { slug: "nuts-seeds", name: "Nuts & seeds", icon: "🥜", sort: 11 },
  { slug: "baking", name: "Baking ingredients", icon: "🧁", sort: 12 },
  { slug: "frozen", name: "Frozen foods", icon: "🧊", sort: 13 },
  { slug: "other", name: "Other ingredients", icon: "🍽️", sort: 14 },
];

const V = "vegetables";
const F = "fruits";
const G = "grains";
const R = "rice-cereals";
const P = "pulses-lentils";
const D = "dairy";
const E = "eggs";
const M = "meat-seafood";
const S = "spices";
const O = "oils-sauces";
const N = "nuts-seeds";
const B = "baking";
const X = "other";

export const ingredientCatalog: SeedCatalogIngredient[] = [
  { canonical: "onion", name: "Onion", aliases: ["pyaz", "pyaaz", "kanda", "vengayam", "ullipaya"], category: V },
  { canonical: "tomato", name: "Tomato", aliases: ["tamatar", "thakkali", "tomatoes"], category: V },
  { canonical: "potato", name: "Potato", aliases: ["aloo", "alu", "batata", "urulaikizhangu", "bangaladumpa"], category: V },
  { canonical: "garlic", name: "Garlic", aliases: ["lehsun", "lasan", "vellulli", "garlic cloves"], category: V },
  { canonical: "ginger", name: "Ginger", aliases: ["adrak", "allam", "adrakh"], category: V },
  { canonical: "green chilli", name: "Green chilli", aliases: ["hari mirch", "green chili", "mirchi", "pachi mirchi"], category: V },
  { canonical: "coriander", name: "Coriander leaves", aliases: ["cilantro", "dhania", "kothmir", "kothimeera", "fresh coriander"], category: V },
  { canonical: "spinach", name: "Spinach", aliases: ["palak", "palakura", "baby spinach"], category: V },
  { canonical: "cauliflower", name: "Cauliflower", aliases: ["gobi", "phool gobi", "gobhi"], category: V },
  { canonical: "green peas", name: "Green peas", aliases: ["peas", "matar", "batani", "pachhi batani"], category: V },
  { canonical: "carrot", name: "Carrot", aliases: ["gajar", "carrots", "carrot"], category: V },
  { canonical: "capsicum", name: "Capsicum", aliases: ["bell pepper", "bell peppers", "shimla mirch", "simla mirch"], category: V },
  { canonical: "cabbage", name: "Cabbage", aliases: ["patta gobi", "bandh gobi"], category: V },
  { canonical: "okra", name: "Okra", aliases: ["lady finger", "ladyfinger", "bhindi", "bendakaya"], category: V },
  { canonical: "eggplant", name: "Eggplant", aliases: ["brinjal", "aubergine", "baingan", "vankaya"], category: V },
  { canonical: "bottle gourd", name: "Bottle gourd", aliases: ["lauki", "doodhi", "sorakaya"], category: V },
  { canonical: "cucumber", name: "Cucumber", aliases: ["kheera", "dosakaya", "cucumbers"], category: V },
  { canonical: "spring onion", name: "Spring onion", aliases: ["scallion", "green onion", "hare pyaz"], category: V },
  { canonical: "mushroom", name: "Mushroom", aliases: ["mushrooms", "khumb"], category: V },
  { canonical: "sweet corn", name: "Sweet corn", aliases: ["corn", "makka", "corn kernels"], category: V },
  { canonical: "french beans", name: "French beans", aliases: ["beans", "green beans", "chikkudu"], category: V },
  { canonical: "beetroot", name: "Beetroot", aliases: ["beet", "chukandar"], category: V },
  { canonical: "radish", name: "Radish", aliases: ["mooli", "daikon"], category: V },
  { canonical: "lemon", name: "Lemon", aliases: ["nimbu", "nimma", "lime", "lemons"], category: V },
  { canonical: "mint", name: "Mint leaves", aliases: ["pudina", "mint"], category: V },
  { canonical: "curry leaf", name: "Curry leaves", aliases: ["kadi patta", "karivepaku", "curry leaves"], category: V },
  { canonical: "banana", name: "Banana", aliases: ["kela", "arati pandu"], category: F },
  { canonical: "apple", name: "Apple", aliases: ["seb"], category: F },
  { canonical: "mango", name: "Mango", aliases: ["aam"], category: F },
  { canonical: "orange", name: "Orange", aliases: ["santra"], category: F },
  { canonical: "strawberry", name: "Strawberry", aliases: ["strawberries"], category: F },
  { canonical: "coconut", name: "Fresh coconut", aliases: ["nariyal", "kobbari"], category: F },
  { canonical: "wheat flour", name: "Wheat flour", aliases: ["atta", "whole wheat flour", "gehu ka atta", "godhuma pindi"], category: G, allergen: "wheat" },
  { canonical: "semolina", name: "Semolina", aliases: ["rava", "sooji", "suji", "upma rava"], category: G, allergen: "wheat" },
  { canonical: "bread", name: "Bread", aliases: ["bread slices", "pav"], category: G, allergen: "wheat" },
  { canonical: "pasta", name: "Pasta", aliases: ["penne", "macaroni", "spaghetti"], category: G, allergen: "wheat" },
  { canonical: "noodles", name: "Hakka noodles", aliases: ["noodles", "hakka noodle"], category: G, allergen: "wheat" },
  { canonical: "vermicelli", name: "Vermicelli", aliases: ["seviyan", "semiya"], category: G, allergen: "wheat" },
  { canonical: "flattened rice", name: "Flattened rice", aliases: ["poha", "beaten rice", "atukulu", "aval"], category: G },
  { canonical: "gram flour", name: "Gram flour", aliases: ["besan", "chickpea flour", "senagapindi"], category: G },
  { canonical: "oats", name: "Oats", aliases: ["rolled oats", "oatmeal", "oat"], category: G },
  { canonical: "maida", name: "Refined flour", aliases: ["all purpose flour", "maida flour"], category: G, allergen: "wheat" },
  { canonical: "rice", name: "Rice", aliases: ["chawal", "cooked rice", "biyyam", "sona masoori"], category: R },
  { canonical: "basmati rice", name: "Basmati rice", aliases: ["basmati", "long grain rice"], category: R },
  { canonical: "dosa batter", name: "Dosa batter", aliases: ["dosa mix", "dosa"], category: R },
  { canonical: "idli batter", name: "Idli batter", aliases: ["idli mix", "idli"], category: R },
  { canonical: "toor dal", name: "Toor dal", aliases: ["arhar dal", "pigeon pea", "tuvar dal", "kandi pappu"], category: P },
  { canonical: "moong dal", name: "Moong dal", aliases: ["mung dal", "yellow moong dal", "pesara pappu"], category: P },
  { canonical: "chana dal", name: "Chana dal", aliases: ["bengal gram", "split chickpea", "senaga pappu"], category: P },
  { canonical: "urad dal", name: "Urad dal", aliases: ["black gram", "urad", "minapappu"], category: P },
  { canonical: "chickpea", name: "Chickpeas", aliases: ["chana", "kabuli chana", "garbanzo beans", "chickpeas"], category: P },
  { canonical: "kidney beans", name: "Kidney beans", aliases: ["rajma", "red kidney beans"], category: P },
  { canonical: "moong sprouts", name: "Moong sprouts", aliases: ["sprouts", "moong sprout", "sprouted moong"], category: P },
  { canonical: "milk", name: "Milk", aliases: ["doodh", "neellu", "full fat milk"], category: D, allergen: "milk" },
  { canonical: "yogurt", name: "Yogurt", aliases: ["curd", "dahi", "perugu", "plain yogurt"], category: D, allergen: "milk" },
  { canonical: "paneer", name: "Paneer", aliases: ["cottage cheese", "panir"], category: D, allergen: "milk" },
  { canonical: "cream", name: "Fresh cream", aliases: ["malai", "heavy cream", "whipping cream"], category: D, allergen: "milk" },
  { canonical: "butter", name: "Butter", aliases: ["makkhan", "venna", "salted butter"], category: D, allergen: "milk" },
  { canonical: "ghee", name: "Ghee", aliases: ["clarified butter", "nei"], category: D, allergen: "milk" },
  { canonical: "cheese", name: "Cheese", aliases: ["mozzarella", "cheddar", "cheese slices"], category: D, allergen: "milk" },
  { canonical: "milk powder", name: "Milk powder", aliases: ["dairy whitener", "khoya"], category: D, allergen: "milk" },
  { canonical: "egg", name: "Egg", aliases: ["eggs", "anda", "kodi guddu"], category: E, allergen: "eggs" },
  { canonical: "chicken", name: "Chicken", aliases: ["chicken pieces", "murgh", "chicken curry cut"], category: M },
  { canonical: "mutton", name: "Mutton", aliases: ["goat meat", "lamb", "gosht"], category: M },
  { canonical: "fish", name: "Fish", aliases: ["fish fillets", "machli", "chepala", "seer fish"], category: M, allergen: "seafood" },
  { canonical: "prawn", name: "Prawns", aliases: ["shrimp", "prawn"], category: M, allergen: "seafood" },
  { canonical: "salt", name: "Salt", aliases: ["namak", "uppu", "table salt"], category: S, staple: true },
  { canonical: "turmeric", name: "Turmeric", aliases: ["haldi", "pasupu", "turmeric powder"], category: S, staple: true },
  { canonical: "red chilli powder", name: "Red chilli powder", aliases: ["lal mirch powder", "chilli powder", "kashmiri chilli powder"], category: S },
  { canonical: "coriander powder", name: "Coriander powder", aliases: ["dhania powder", "ground coriander"], category: S },
  { canonical: "cumin seed", name: "Cumin seeds", aliases: ["jeera", "jeelakarra", "cumin"], category: S, staple: true },
  { canonical: "mustard seed", name: "Mustard seeds", aliases: ["rai", "sarson", "aavalu"], category: S, staple: true },
  { canonical: "garam masala", name: "Garam masala", aliases: ["garam masala powder"], category: S },
  { canonical: "asafoetida", name: "Asafoetida", aliases: ["hing", "inguva"], category: S },
  { canonical: "fenugreek seed", name: "Fenugreek seeds", aliases: ["methi dana", "menthulu", "methi seeds"], category: S },
  { canonical: "bay leaf", name: "Bay leaf", aliases: ["tej patta", "biryani leaf"], category: S },
  { canonical: "cardamom", name: "Cardamom", aliases: ["elaichi", "yelakkai", "green cardamom"], category: S },
  { canonical: "cinnamon", name: "Cinnamon", aliases: ["dalchini", "chekka"], category: S },
  { canonical: "clove", name: "Cloves", aliases: ["laung", "lavangam"], category: S },
  { canonical: "black pepper", name: "Black pepper", aliases: ["kali mirch", "miriyalu", "peppercorns"], category: S, staple: true },
  { canonical: "tamarind", name: "Tamarind", aliases: ["imli", "chinna chintakaya", "tamarind paste"], category: S },
  { canonical: "saffron", name: "Saffron", aliases: ["kesar", "zafran"], category: S },
  { canonical: "chaat masala", name: "Chaat masala", aliases: ["chat masala"], category: S },
  { canonical: "sambar powder", name: "Sambar powder", aliases: ["sambhar powder"], category: S },
  { canonical: "chole masala", name: "Chole masala", aliases: ["chana masala"], category: S },
  { canonical: "biryani masala", name: "Biryani masala", aliases: ["biriyani masala"], category: S },
  { canonical: "cooking oil", name: "Cooking oil", aliases: ["oil", "vegetable oil", "sunflower oil", "refined oil"], category: O, staple: true },
  { canonical: "olive oil", name: "Olive oil", aliases: ["extra virgin olive oil"], category: O },
  { canonical: "soy sauce", name: "Soy sauce", aliases: ["soya sauce"], category: O, allergen: "soy" },
  { canonical: "vinegar", name: "Vinegar", aliases: ["sirka", "white vinegar"], category: O },
  { canonical: "tomato ketchup", name: "Tomato ketchup", aliases: ["ketchup", "tomato sauce"], category: O },
  { canonical: "coconut milk", name: "Coconut milk", aliases: ["nariyal milk"], category: O },
  { canonical: "honey", name: "Honey", aliases: ["shahad"], category: O },
  { canonical: "jaggery", name: "Jaggery", aliases: ["gur", "bellam"], category: O },
  { canonical: "sugar", name: "Sugar", aliases: ["cheeni", "panchadara"], category: O, staple: true },
  { canonical: "peanut", name: "Peanuts", aliases: ["groundnut", "moongphali", "pallilu"], category: N, allergen: "peanuts" },
  { canonical: "cashew", name: "Cashews", aliases: ["kaju", "cashew nuts"], category: N, allergen: "tree nuts" },
  { canonical: "almond", name: "Almonds", aliases: ["badam", "almond"], category: N, allergen: "tree nuts" },
  { canonical: "sesame seed", name: "Sesame seeds", aliases: ["til", "nuvvulu"], category: N },
  { canonical: "baking soda", name: "Baking soda", aliases: ["soda bicarb", "meetha soda"], category: B },
  { canonical: "baking powder", name: "Baking powder", aliases: [], category: B },
  { canonical: "cocoa powder", name: "Cocoa powder", aliases: ["cocoa"], category: B },
  { canonical: "vanilla essence", name: "Vanilla essence", aliases: ["vanilla extract"], category: B },
  { canonical: "corn flour", name: "Corn flour", aliases: ["cornflour", "corn starch"], category: B },
  { canonical: "oregano", name: "Dried oregano", aliases: ["oregano"], category: S },
  { canonical: "water", name: "Water", aliases: ["pani", "neellu"], category: X, staple: true },
  { canonical: "tea leaves", name: "Tea leaves", aliases: ["chai patti"], category: X },
];

export { recipes } from "./seed-recipes";
export type { SeedRecipe };
