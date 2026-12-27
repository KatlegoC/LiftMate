import Header from './components/Header';
import Hero from './components/Hero';
import Features from './components/Features';
import HowItWorks from './components/HowItWorks';
import Safety from './components/Safety';
import Terms from './components/Terms';
import CTA from './components/CTA';
import Footer from './components/Footer';
import AvailableRides from './components/AvailableRides';
import { WhatsAppFormRoute } from './wa/WhatsAppForms';
import { PayReturnPage } from './pay/PayReturn';
import { AdminMoneyPage } from './admin/AdminMoney';

function App() {
  const path = window.location.pathname;

  if (path.startsWith('/wa/')) {
    return <WhatsAppFormRoute />;
  }

  if (path === '/pay/return') {
    return <PayReturnPage />;
  }

  if (path === '/admin/money') {
    return <AdminMoneyPage />;
  }

  if (path === '/terms') {
    return (
      <div className="min-h-screen">
        <Header />
        <main>
          <Terms />
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Header />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <AvailableRides />
        <Safety />
        <CTA />
      </main>
      <Footer />
    </div>
  );
}

export default App;
