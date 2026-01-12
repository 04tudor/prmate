import React from "react";
import AppRoutes from "./routes/AppRoutes";
import './index.css';
import { ThemeProvider } from './contexts/ThemeContext'; 

function App(){
    console.log("Backend URL:", process.env.REACT_APP_BACKEND_URL);
    return (
      <ThemeProvider>
      <div className="App">
        <AppRoutes />
      </div>
    </ThemeProvider>
  );
}

export default App;