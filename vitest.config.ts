import { configDefaults, defineConfig } from "vitest/config";

// Les copies de travail des tâches planifiées (.worktrees/) contiennent leurs propres tests : on ne les lance pas d'ici.
export default defineConfig({
  test: { exclude: [...configDefaults.exclude, "**/.worktrees/**"] },
});
