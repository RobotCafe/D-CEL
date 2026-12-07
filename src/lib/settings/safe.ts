import "server-only";
import { cache } from "react";
import { defaultSettings, type Settings } from "./definitions";
import { getSettings } from "./store";

/**
 * Settings for public pages: falls back to the defaults if the database cannot
 * be reached, so the front page and terms still render. Admin and member pages
 * use getSettings() and fail loudly instead.
 */
export const getSettingsSafe = cache(async (): Promise<Settings> => {
  try {
    return await getSettings();
  } catch (err) {
    console.error("Settings could not be loaded; using defaults.", err);
    return defaultSettings();
  }
});
