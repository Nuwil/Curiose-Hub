const user = Auth.user();

function greetUser(user) {
  const name =
    typeof user?.name === "string" && user.name.trim()
      ? user.name.trim()
      : "there";
  return `Welcome back, ${name}. Manage your profile and account preferences here.`;
}

document.getElementById("greetUser").textContent = greetUser(user);
