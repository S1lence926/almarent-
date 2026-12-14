import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CityProvider } from './context/CityContext';
import { ThemeProvider } from './context/ThemeContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { RequireAuth } from './components/RequireAuth';
import { ScrollToTop } from './components/ScrollToTop';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Profile } from './pages/Profile';
import { Favorites } from './pages/Favorites';
import { Chat } from './pages/Chat';
import { ChatRoom } from './pages/ChatRoom';
import { CreateListing } from './pages/CreateListing';
import { ListingDetail } from './pages/ListingDetail';
import { MyListings } from './pages/MyListings';
import { MapView } from './pages/MapView';
import { NotFound } from './pages/NotFound';
import { BookingTrustStay } from './pages/BookingTrustStay';

function App() {
  return (
    <ThemeProvider>
      <CityProvider>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Navbar />
            <main>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/listings/:id" element={<ListingDetail />} />
                <Route path="/map" element={<MapView />} />
                <Route
                  path="/profile"
                  element={<RequireAuth><Profile /></RequireAuth>}
                />
                <Route
                  path="/favorites"
                  element={<RequireAuth><Favorites /></RequireAuth>}
                />
                <Route
                  path="/chats"
                  element={<RequireAuth><Chat /></RequireAuth>}
                />
                <Route
                  path="/chats/:id"
                  element={<RequireAuth><ChatRoom /></RequireAuth>}
                />
                <Route
                  path="/listings/create"
                  element={<RequireAuth><CreateListing /></RequireAuth>}
                />
                <Route
                  path="/my-listings"
                  element={<RequireAuth><MyListings /></RequireAuth>}
                />
                <Route
                  path="/bookings/:id"
                  element={<RequireAuth><BookingTrustStay /></RequireAuth>}
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </main>
            <Footer />
          </BrowserRouter>
        </AuthProvider>
      </CityProvider>
    </ThemeProvider>
  );
}

export default App;
