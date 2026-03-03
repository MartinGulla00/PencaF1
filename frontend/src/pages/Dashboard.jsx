import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"

export default function Dashboard() {
  const [user, setUser] = useState(null)
  const [races, setRaces] = useState([])
  const [standings, setStandings] = useState([])
  const [drivers, setDrivers] = useState([])
  const [nextRace, setNextRace] = useState(null)
  const [hasPrediction, setHasPrediction] = useState(false)
  const [showModal, setShowModal] = useState(false)

  const [prediction, setPrediction] = useState({
    qualy_p1: "",
    race_p1: "",
    race_p2: "",
    race_p3: "",
    fastest_lap: ""
  })

  const [countdown, setCountdown] = useState("")
  const [showDropdown, setShowDropdown] = useState(false)
  const [myPredictions, setMyPredictions] = useState([])

  const fetchMyPredictions = async () => {
    try {
      const res = await fetch("http://localhost:8000/my-predictions", {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`
        }
      })

      const data = await res.json()
      setMyPredictions(data)
    } catch (err) {
      console.error("Error cargando historial:", err)
    }
  }

  const navigate = useNavigate()
  const token = localStorage.getItem("token")

  const checkPrediction = async (raceId) => {
    const token = localStorage.getItem("token")

    try {
      const res = await fetch(`http://localhost:8000/predict/${raceId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (res.status === 200) {
        setHasPrediction(true)
      } else {
        setHasPrediction(false)
      }

    } catch (err) {
      console.error("Error checking prediction:", err)
      setHasPrediction(false)
    }
  }

  useEffect(() => {
    if (!token) {
      navigate("/")
      return
    }

    fetchUser()
    fetchRaces()
    fetchDrivers()
    fetchStandings()
    fetchMyPredictions()

  }, [token])

  //useEffect que chequea predicción
  useEffect(() => {
    if (nextRace) {
      checkPrediction(nextRace.id)
    }
  }, [nextRace])

  useEffect(() => {
    if (!nextRace) return

    const interval = setInterval(() => {
      const now = new Date()
      const raceDate = new Date(nextRace.date)
      const diff = raceDate - now

      if (diff <= 0) {
        setCountdown("¡Race Weekend! 🏁")
        return
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24))
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24)

      setCountdown(`${days} días ${hours} horas`)
    }, 1000)

    return () => clearInterval(interval)
  }, [nextRace])

  const fetchUser = async () => {
    const res = await fetch("http://localhost:8000/me", {
      headers: { Authorization: `Bearer ${token}` }
    })
    const data = await res.json()
    setUser(data)
  }

  const fetchDrivers = async () => {
    const res = await fetch("http://localhost:8000/drivers")
    const data = await res.json()
    setDrivers(data)
  }

  const fetchRaces = async () => {
    try {
      const res = await fetch("http://localhost:8000/races/2026")
      const data = await res.json()

      console.log("Carreras recibidas:", data)

      if (!Array.isArray(data) || data.length === 0) {
        setRaces([])
        setNextRace(null)
        return
      }

      // Ordenamos todas las carreras por fecha
      const sorted = [...data].sort(
        (a, b) => new Date(a.date) - new Date(b.date)
      )

      setRaces(sorted)

      // Comparación segura solo por fecha (sin hora)
      const today = new Date().toISOString().split("T")[0]

      const upcoming = sorted.find(r => r.date >= today)

      // Fallback inteligente:
      // si no encuentra futura, mostramos la primera del calendario
      setNextRace(upcoming || sorted[0])

    } catch (err) {
      console.error("Error cargando carreras:", err)
    }
  }

  const fetchStandings = async () => {
    const res = await fetch("http://localhost:8000/standings")
    const data = await res.json()
    setStandings(data)
  }

  const openModal = async () => {
    if (!nextRace) return

    // Si ya existe predicción, la traemos
    if (hasPrediction) {
      try {
        const res = await fetch(
          `http://localhost:8000/predict/${nextRace.id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )

        if (res.ok) {
          const data = await res.json()

          setPrediction({
            qualy_p1: data.qualy_p1 || "",
            race_p1: data.race_p1 || "",
            race_p2: data.race_p2 || "",
            race_p3: data.race_p3 || "",
            fastest_lap: data.fastest_lap || ""
          })
        }

      } catch (err) {
        console.error("Error loading prediction:", err)
      }
    } else {
      // Si no existe, limpiamos
      setPrediction({
        qualy_p1: "",
        race_p1: "",
        race_p2: "",
        race_p3: "",
        fastest_lap: ""
      })
    }

    setShowModal(true)
  }

  const handleSubmit = async () => {
    const selected = [
      prediction.race_p1,
      prediction.race_p2,
      prediction.race_p3
    ]

    if (new Set(selected).size !== selected.length) {
      alert("No podés repetir pilotos en el podio")
      return
    }

    const method = hasPrediction ? "PUT" : "POST"

    try {
      const res = await fetch(
        `http://localhost:8000/predict/${nextRace.id}`,
        {
          method: method,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(prediction)
        }
      )

      const data = await res.json()

      if (!res.ok) {
        alert(data.detail)
      } else {
        alert(
          hasPrediction
            ? "Predicción actualizada 🏁"
            : "Predicción guardada 🏁"
        )

        setHasPrediction(true)
        setShowModal(false)
      }

    } catch (err) {
      console.error("Error guardando predicción:", err)
    }
  }

  const userPosition = standings.findIndex(
    s => s.email === user.email
  ) + 1

  const userPoints = standings.find(
    s => s.email === user.email
  )?.points || 0

  if (!user) return <p style={{ color: "white" }}>Cargando...</p>

  const today = new Date().toISOString().split("T")[0]

  const upcomingRaces = races
    .filter(r => r.date >= today)
    .filter(r => r.id !== nextRace?.id)

  const renderSelect = (label, field) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <label style={{ fontSize: "0.9rem", color: "#aaa" }}>{label}</label>
      <select
        style={styles.select}
        value={prediction[field]}
        onChange={e =>
          setPrediction({
            ...prediction,
            [field]: e.target.value
          })
        }
      >
        <option value="">Seleccionar piloto</option>
        {drivers.map(d => (
          <option key={d.id} value={d.code}>
            {d.code} - {d.name}
          </option>
        ))}
      </select>
    </div>
  )

  return (
    <div style={styles.container}>
      <div style={styles.topBar}>
        <div style={styles.topBarContent}>
          <div style={styles.logo}>
            F1 PENCA 🏁
          </div>

          <div style={{ position: "relative" }}>
            <div
              style={styles.avatar}
              onClick={() => setShowDropdown(!showDropdown)}
            >
              {user.email.charAt(0).toUpperCase()}
            </div>

            {showDropdown && (
              <div style={styles.dropdown}>
                <div style={styles.dropdownItem}>
                  <strong>{user.email}</strong>
                </div>

                <div style={styles.dropdownItem}>
                  🏆 {userPoints} pts
                </div>

                <div style={styles.dropdownItem}>
                  📊 Posición: {userPosition || "-"}
                </div>

                <div style={styles.dropdownDivider}></div>
                  <div style={{ ...styles.dropdownItem, fontWeight: "bold" }}>
                    📜 Historial
                  </div>

                  {myPredictions.length === 0 ? (
                    <div style={styles.dropdownItem}>
                      Sin predicciones aún
                    </div>
                  ) : (
                    myPredictions.slice(0, 5).map((p, index) => (
                      <div key={index} style={styles.predictionItem}>
                        <div style={{ fontWeight: "bold" }}>
                          {p.race_name}
                        </div>
                        <div style={{ fontSize: "0.8rem", opacity: 0.7 }}>
                          P1: {p.p1} | P2: {p.p2} | P3: {p.p3}
                        </div>
                      </div>
                    ))
                  )}

                <div
                  style={{ ...styles.dropdownItem, color: "#e10600", cursor: "pointer" }}
                  onClick={() => {
                    localStorage.removeItem("token")
                    navigate("/")
                  }}
                >
                  Logout
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {nextRace && (
        <div style={styles.card}>
          <h2>{nextRace.name}</h2>
          <p>{nextRace.date}</p>
          <p style={{ marginTop: 10, color: "#e10600", fontWeight: "bold"}}> ⏳ {countdown}</p>
          <button style={styles.button} onClick={openModal}>
            {hasPrediction 
              ? "Ver / Editar Predicción" 
              : "Hacer Predicción"
            }
          </button>
          {hasPrediction && (
            <div style={styles.badge}>
              ✔ Predicción enviada
            </div>
          )}
        </div>
      )}

      <div style={styles.card}>
        <h2>📅 Próximas Carreras</h2>

        {upcomingRaces.length === 0 ? (
          <p>No hay más carreras este año.</p>
        ) : (
          <div style={styles.raceList}>
            {upcomingRaces.slice(0, 5).map(r => (
              <div key={r.id} style={styles.raceItem}>
                <div>
                  <strong>Round {r.round}</strong> — {r.name}
                </div>
                <div style={{ color: "#aaa", fontSize: "0.85rem" }}>
                  {r.date}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={styles.card}>
        <h2>🏆 Championship Standings</h2>

        {standings.length > 0 && (
          <div style={styles.podium}>
            {standings.slice(0, 3).map((s, index) => {
              const medal = index === 0 ? "🥇" :
                            index === 1 ? "🥈" : "🥉"

              const style =
                index === 0 ? styles.podiumFirst :
                index === 1 ? styles.podiumSecond :
                              styles.podiumThird

              return (
                <div key={index} style={style}>
                  {medal} {s.email}
                  <span>{s.points} pts</span>
                </div>
              )
            })}
          </div>
        )}

        <ol style={{ marginTop: 20 }}>
          {standings.slice(3).map((s, i) => (
            <li key={i}>
              {s.email} - {s.points} pts
            </li>
          ))}
        </ol>
      </div>

      {showModal && (
        <div style={styles.modal}>
          <div style={styles.modalContent}>
            <h2>
              Predicción - {nextRace?.name}
            </h2>

            {renderSelect("Pole Position (Qualy P1)", "qualy_p1")}
            {renderSelect("Carrera P1 🥇", "race_p1")}
            {renderSelect("Carrera P2 🥈", "race_p2")}
            {renderSelect("Carrera P3 🥉", "race_p3")}
            {renderSelect("Vuelta Rápida ⚡", "fastest_lap")}

            {nextRace?.has_sprint && (
  <>          {renderSelect("Sprint P1 🥇", "sprint_p1")}
              {renderSelect("Sprint P2 🥈", "sprint_p2")}
              {renderSelect("Sprint P3 🥉", "sprint_p3")}
              </>
            )}

            <button style={styles.button} onClick={handleSubmit}>
              Guardar Predicción
            </button>

            <button
              style={styles.cancel}
              onClick={() => setShowModal(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

const styles = {
  container: {
    padding: "2rem",
    color: "white",
    background: "radial-gradient(circle at top, #111 0%, #0b0b0b 60%)",
    minHeight: "100vh",
    fontFamily: "Segoe UI, sans-serif"
  },
  card: {
    background: "#111",
    padding: "1.8rem",
    borderRadius: 14,
    marginTop: 25,
    border: "1px solid rgba(225,6,0,0.4)",
    boxShadow: "0 0 20px rgba(225,6,0,0.08)"
  },
  button: {
    marginTop: 20,
    padding: "0.8rem 1.2rem",
    background: "linear-gradient(90deg,#e10600,#ff2a2a)",
    border: "none",
    borderRadius: 8,
    color: "white",
    cursor: "pointer",
    fontWeight: "bold",
    letterSpacing: "0.5px",
    transition: "0.2s"
  },
  select: {
    padding: "0.7rem",
    backgroundColor: "#1a1a1a",
    color: "white",
    border: "1px solid #e10600",
    borderRadius: "8px"
  },
  raceList: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    marginTop: 15
  },
  raceItem: {
    padding: "1rem",
    background: "linear-gradient(145deg,#1a1a1a,#161616)",
    borderRadius: 12,
    border: "1px solid #222",
    transition: "all 0.2s ease",
    cursor: "pointer"
  },
  modal: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: "rgba(0,0,0,0.9)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center"
  },
  modalContent: {
    background: "#111",
    padding: 35,
    borderRadius: 16,
    display: "flex",
    flexDirection: "column",
    gap: 18,
    minWidth: 380,
    border: "1px solid rgba(225,6,0,0.5)",
    boxShadow: "0 0 30px rgba(225,6,0,0.15)"
  },
  cancel: {
    background: "#222",
    color: "white",
    padding: "0.7rem 1rem",
    border: "none",
    borderRadius: 8,
    cursor: "pointer"
  },
  badge: {
    marginTop: 12,
    background: "#1f3d1f",
    color: "#4cff4c",
    padding: "0.4rem 0.8rem",
    borderRadius: 20,
    fontSize: "0.8rem",
    width: "fit-content"
  },
  podium: {
    display: "flex",
    justifyContent: "center",
    alignItems: "flex-end",
    gap: 20,
    marginTop: 20
  },
  podiumFirst: {
    background: "#e10600",
    padding: "1.2rem",
    borderRadius: 10,
    textAlign: "center",
    minWidth: 130,
    height: 120,
    display: "flex",
    flexDirection: "column",
    justifyContent: "center"
  },
  podiumSecond: {
    background: "#555",
    padding: "1rem",
    borderRadius: 10,
    textAlign: "center",
    minWidth: 120,
    height: 90,
    display: "flex",
    flexDirection: "column",
    justifyContent: "center"
  },
  podiumThird: {
    background: "#7a4c2f",
    padding: "0.9rem",
    borderRadius: 10,
    textAlign: "center",
    minWidth: 110,
    height: 70,
    display: "flex",
    flexDirection: "column",
    justifyContent: "center"
  },
  topBar: {
    background: "#e10600",
    padding: "1rem 2rem",
    marginBottom: 30
  },
  topBarContent: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    maxWidth: "1200px",
    margin: "0 auto"
  },
  logo: {
    fontWeight: "bold",
    letterSpacing: "2px",
    fontSize: "1.2rem"
  },
  userSection: {
    display: "flex",
    alignItems: "center",
    gap: 20
  },
  userEmail: {
    fontSize: "0.9rem",
    fontWeight: "500"
  },
  logoutButton: {
    background: "black",
    color: "white",
    border: "1px solid white",
    padding: "0.4rem 0.8rem",
    borderRadius: 6,
    cursor: "pointer",
    fontSize: "0.8rem"
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: "50%",
    background: "black",
    border: "2px solid white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "bold",
    cursor: "pointer",
    fontSize: "1rem"
  },
  dropdown: {
    position: "absolute",
    right: 0,
    top: 50,
    background: "#111",
    border: "1px solid rgba(225,6,0,0.4)",
    borderRadius: 10,
    padding: "0.8rem",
    minWidth: 220,
    boxShadow: "0 0 20px rgba(0,0,0,0.6)",
    display: "flex",
    flexDirection: "column",
    gap: 10,
    zIndex: 100
  },
  dropdownItem: {
    fontSize: "0.9rem"
  },
  dropdownDivider: {
    height: 1,
    background: "rgba(255,255,255,0.1)",
    margin: "0.5rem 0"
  },
  predictionItem: {
    background: "rgba(255,255,255,0.05)",
    padding: "0.4rem",
    borderRadius: 6,
    fontSize: "0.85rem"
  },
}