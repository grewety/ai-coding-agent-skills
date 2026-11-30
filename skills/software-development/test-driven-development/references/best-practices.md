# Test design

Assert observable results through a stable interface. Use representative inputs and independently derived expected outcomes. Avoid assertions that repeat the implementation's calculation, inspect private state merely to mirror a method, or pass when the behavior is absent. A failing test should distinguish the missing behavior from a broken fixture. Keep each red-green slice focused, and run the relevant suite after refactoring.
