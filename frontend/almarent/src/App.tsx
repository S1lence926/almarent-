import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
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
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/chats" element={<Chat />} />
          <Route path="/chats/:id" element={<ChatRoom />} />
          <Route path="/listings/create" element={<CreateListing />} />
          <Route path="/listings/:id" element={<ListingDetail />} />
          <Route path="/my-listings" element={<MyListings />} />
          <Route path="/map" element={<MapView />} />
          <Route path="/bookings/:id" element={<BookingTrustStay />} />
          {/* Идея 3 из шорт-листа: страница 404 вместо пустого экрана */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;