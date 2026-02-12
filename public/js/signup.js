document.getElementById("signupForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const username = document.getElementById("username").value.trim();
  const firstname = document.getElementById("firstname").value.trim();
  const lastname = document.getElementById("lastname").value.trim();
  const password = document.getElementById("password").value.trim();

  const msg = document.getElementById("msg");
  msg.innerText = "";

  try {
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, firstname, lastname, password })
    });

    const data = await res.json();

    if (!res.ok) {
      msg.innerText = data.message || "Signup failed";
      return;
    }

    msg.innerText = "Signup successful! Redirecting to login...";
    setTimeout(() => {
      window.location.href = "/view/login.html";
    }, 800);
  } catch (err) {
    msg.innerText = "Network error.";
  }
});
