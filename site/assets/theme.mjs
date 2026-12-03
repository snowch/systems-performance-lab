// Theme preference is independent of lesson progress/reset.
const control = document.getElementById("theme");
const key = "systems-performance-lab:theme";
const valid = (value) => ["system", "light", "dark"].includes(value);
function apply(value) {
  control.value = valid(value) ? value : "system";
  if (control.value === "system") {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = control.value;
  }
}
try {
  apply(localStorage.getItem(key));
} catch {
  apply("system");
}
control.addEventListener("change", () => {
  apply(control.value);
  try {
    localStorage.setItem(key, control.value);
  } catch {
    /* Current view still updates. */
  }
});
