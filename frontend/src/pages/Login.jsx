import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { API_BASE } from "../config.js"


export default function Login() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()

    try {
      const response = await fetch(`${API_BASE}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        alert(data.detail || "Error en login")
        return
      }

      // 🔐 Guardamos token
      localStorage.setItem("token", data.access_token)

      // 🚀 Redirigimos
      navigate("/dashboard")

    } catch (error) {
      console.error("Error:", error)
    }
  }


  return (
    <div style={styles.card}>
      <h1>Login</h1>

      <form onSubmit={handleSubmit} style={styles.form}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={styles.input}
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={styles.input}
        />

        <button type="submit" style={styles.button}>
          Ingresar
        </button>
      </form>
    </div>
  )
}

const styles = {
  card: {
    maxWidth: "400px",
    margin: "0 auto",
    backgroundColor: "#1c1c1c",
    padding: "2rem",
    borderRadius: "10px"
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "1rem"
  },
  input: {
    padding: "0.8rem",
    borderRadius: "5px",
    border: "none"
  },
  button: {
    padding: "0.8rem",
    borderRadius: "5px",
    border: "none",
    backgroundColor: "#e10600",
    color: "white",
    cursor: "pointer"
  }
}
