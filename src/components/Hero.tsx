import React from 'react';
import { ArrowRight, ShieldCheck, MapPin, CheckCircle } from 'lucide-react';
import { BOOK_WHATSAPP_URL, DRIVE_WHATSAPP_URL } from '../lib/whatsapp';

interface HeroProps {
  onPostRide?: () => void;
  onFindRide?: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onPostRide, onFindRide }) => {
  return (
    <section className="relative bg-gradient-to-br from-emerald-50 to-white py-20 lg:py-32">
      {/* Mobile Background Image */}
      <div className="absolute inset-0 lg:hidden z-0">
        <img
          src="/images/IMG_3011.JPG"
          alt="South African transport"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-black/40"></div>
      </div>
      
      <div className="container mx-auto px-4 relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left Content */}
          <div className="text-center lg:text-left">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white lg:text-gray-900 mb-6 drop-shadow-lg">
              Connect. Travel. Together.
              <span className="text-emerald-400 lg:text-emerald-600 block mt-2 drop-shadow-lg">Across South Africa</span>
            </h1>
            <p className="text-lg text-white/80 lg:text-gray-600 mb-4 drop-shadow-md">
              No Fees. No Hassle.
            </p>
            <p className="text-xl text-white lg:text-gray-600 mb-8 drop-shadow-md">
              Join a free community of drivers and riders sharing journeys safely across provinces.
              Post a ride or find one instantly. No commissions. No subscriptions. Totally free.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              <a
                href={BOOK_WHATSAPP_URL}
                className="bg-emerald-600 text-white px-8 py-4 rounded-lg text-lg font-semibold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-lg"
              >
                Book a lift on WhatsApp
                <ArrowRight size={20} />
              </a>
              <a
                href={DRIVE_WHATSAPP_URL}
                className="bg-white text-emerald-600 px-8 py-4 rounded-lg text-lg font-semibold border-2 border-emerald-600 hover:bg-emerald-50 transition-colors shadow-lg"
              >
                Drive with liftmate
              </a>
            </div>
            <div className="mt-4 flex flex-col gap-2 text-sm sm:flex-row sm:justify-center lg:justify-start">
              <button type="button" onClick={onFindRide} className="text-white/90 underline lg:text-emerald-700">Browse listed trips</button>
              <button type="button" onClick={onPostRide} className="text-white/90 underline lg:text-emerald-700">Post on the website</button>
            </div>

            {/* Stats - Icons Only */}
            <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="text-center lg:text-left">
                <div className="flex items-center justify-center lg:justify-start gap-2 text-emerald-400 lg:text-emerald-600 mb-2">
                  <ShieldCheck size={32} className="drop-shadow-md" />
                </div>
                <p className="text-white lg:text-gray-600 text-sm font-semibold drop-shadow-md">Community Verified</p>
              </div>
              <div className="text-center lg:text-left">
                <div className="flex items-center justify-center lg:justify-start gap-2 text-emerald-400 lg:text-emerald-600 mb-2">
                  <CheckCircle size={32} className="drop-shadow-md" />
                </div>
                <p className="text-white lg:text-gray-600 text-sm font-semibold drop-shadow-md">Safe & Reliable</p>
              </div>
              <div className="text-center lg:text-left">
                <div className="flex items-center justify-center lg:justify-start gap-2 text-emerald-400 lg:text-emerald-600 mb-2">
                  <MapPin size={32} className="drop-shadow-md" />
                </div>
                <p className="text-white lg:text-gray-600 text-sm font-semibold drop-shadow-md">Local Routes</p>
              </div>
              <div className="text-center lg:text-left">
                <div className="flex items-center justify-center lg:justify-start gap-2 text-emerald-400 lg:text-emerald-600 mb-2">
                  <CheckCircle size={32} className="drop-shadow-md" />
                </div>
                <p className="text-white lg:text-gray-600 text-sm font-semibold drop-shadow-md">Free & Hassle-Free</p>
              </div>
            </div>
          </div>

          {/* Map Image - Mobile and Desktop */}
          <div className="relative lg:block">
            <div className="rounded-2xl overflow-hidden shadow-2xl mt-8 lg:mt-0">
              <img
                src="/images/LiftMap.png"
                alt="LiftMate map"
                className="w-full h-auto"
              />
            </div>
            {/* Decorative element - Desktop Only */}
            <div className="absolute -bottom-6 -left-6 w-24 h-24 bg-emerald-500 rounded-full opacity-20 -z-10 hidden lg:block"></div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;

