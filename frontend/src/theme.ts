// Lumiqo design tokens — premium navy + violet + gold
export const colors = {
  navy: "#0B0F2E",
  navy2: "#131840",
  navy3: "#1A1F4A",
  navy4: "#222858",
  violet: "#7C5CFC",
  violetL: "#9B7FFD",
  violetD: "#5A3ECA",
  lavender: "#C8B8FF",
  lavender2: "#EDE8FF",
  gold: "#D4A843",
  goldL: "#F0C76A",
  ivory: "#FAF8F2",
  ivory2: "#F4F2FA",
  green: "#1D9E75",
  red: "#E05C5C",
  orange: "#E8883A",
  muted: "#6B5FAA",
  muted2: "#8B7FCC",
  border: "rgba(200,184,255,0.15)",
  border2: "rgba(200,184,255,0.25)",
};

export const fontFamily = {
  serif: "PlayfairDisplay_700Bold",
  serifReg: "PlayfairDisplay_400Regular",
  sans: "DMSans_400Regular",
  sansMed: "DMSans_500Medium",
  sansBold: "DMSans_700Bold",
  mono: "DMMono_500Medium",
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

export const spacing = (n: number) => n * 4;

export const shadow = {
  premium: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 8,
  },
  glow: {
    shadowColor: colors.violet,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 18,
    elevation: 8,
  },
  goldGlow: {
    shadowColor: colors.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 6,
  },
};

// Centre placeholder banners (used when centre has no banner yet)
export const PLACEHOLDER_BANNERS = [
  "https://images.unsplash.com/photo-1554896541-dff010081afe?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NTN8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBsaWJyYXJ5fGVufDB8fHx8MTc3ODEwMjIxNHww&ixlib=rb-4.1.0&q=85&w=1200",
  "https://images.unsplash.com/photo-1674653760708-f521366e5cde?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NTN8MHwxfHNlYXJjaHwzfHxtb2Rlcm4lMjBsaWJyYXJ5fGVufDB8fHx8MTc3ODEwMjIxNHww&ixlib=rb-4.1.0&q=85&w=1200",
  "https://images.pexels.com/photos/1837726/pexels-photo-1837726.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1ODB8MHwxfHNlYXJjaHwyfHxzdHVkZW50cyUyMHN0dWR5aW5nfGVufDB8fHx8MTc3ODEwMjIxM3ww&ixlib=rb-4.1.0&q=85&w=1200",
  "https://images.pexels.com/photos/9158769/pexels-photo-9158769.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
];

export const HERO_BG = "https://images.unsplash.com/photo-1771448234263-ddb541f37d57?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA3MDR8MHwxfHNlYXJjaHwxfHxkYXJrJTIwcHVycGxlJTIwYWJzdHJhY3QlMjBiYWNrZ3JvdW5kfGVufDB8fHx8MTc3ODEwMjIxN3ww&ixlib=rb-4.1.0&q=85&w=1200";

export const FACULTY_AVATARS = [
  "https://images.unsplash.com/photo-1560250097-0b93528c311a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjY2NjV8MHwxfHNlYXJjaHwxfHxwcm9mZXNzaW9uYWwlMjBoZWFkc2hvdHxlbnwwfHx8fDE3Nzc5ODYyODN8MA&ixlib=rb-4.1.0&q=85&w=400",
  "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjY2NjV8MHwxfHNlYXJjaHwzfHxwcm9mZXNzaW9uYWwlMjBoZWFkc2hvdHxlbnwwfHx8fDE3Nzc5ODYyODN8MA&ixlib=rb-4.1.0&q=85&w=400",
];

export const CLASSES = [
  "1st Std", "2nd Std", "3rd Std", "4th Std", "5th Std",
  "6th Std", "7th Std", "8th Std", "9th Std", "10th Std",
  "11th Std", "12th Std",
];
