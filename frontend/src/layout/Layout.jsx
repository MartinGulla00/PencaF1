export default function Layout({ children }) {
  return (
    <div style={styles.container}>

      <main style={styles.main}>
        {children}
      </main>
    </div>
  )
}

const styles = {
  container: {
    minHeight: "100vh",
    backgroundColor: "#0f0f0f",
    color: "white",
    fontFamily: "Arial, sans-serif"
  },
  header: {
    backgroundColor: "#e10600",
    padding: "1rem",
    textAlign: "center"
  },
  logo: {
    margin: 0
  },
  main: {
    padding: "2rem"
  }
}
