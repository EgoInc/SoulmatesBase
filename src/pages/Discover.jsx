import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Heart, X, MapPin, Info, ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function Discover() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showDetails, setShowDetails] = useState(false);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);
      
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      if (profiles.length > 0) {
        setUserProfile(profiles[0]);
      }
    } catch (error) {
      console.error("Error loading profile:", error);
    }
  };

  const { data: potentialMatches = [], isLoading } = useQuery({
    queryKey: ['potentialMatches', userProfile?.id],
    queryFn: async () => {
      const allProfiles = await base44.entities.UserProfile.list();
      
      const filtered = allProfiles.filter(profile => {
        if (profile.user_id === currentUser.id) return false;
        if (profile.status === "in_couple") return false;
        if (profile.account_type === "coach") return false;
        
        if (userProfile?.looking_for && userProfile.looking_for !== "any") {
          if (profile.gender !== userProfile.looking_for) return false;
        }
        
        if (userProfile?.location && profile.location) {
          if (profile.location !== userProfile.location) return false;
        }
        
        return true;
      });

      const matches = await base44.entities.Match.list();
      const myMatchUserIds = new Set(
        matches
          .filter(m => m.user1_id === currentUser.id || m.user2_id === currentUser.id)
          .map(m => m.user1_id === currentUser.id ? m.user2_id : m.user1_id)
      );

      const unmatched = filtered.filter(p => !myMatchUserIds.has(p.user_id));
      
      return unmatched.sort(() => Math.random() - 0.5);
    },
    enabled: !!currentUser && !!userProfile
  });

  const swipeMutation = useMutation({
    mutationFn: async ({ targetUserId, liked }) => {
      const existingMatches = await base44.entities.Match.filter({
        user1_id: currentUser.id,
        user2_id: targetUserId
      });

      if (existingMatches.length > 0) {
        const match = existingMatches[0];
        await base44.entities.Match.update(match.id, {
          user1_liked: liked,
          matched: liked && match.user2_liked
        });
        return { matched: liked && match.user2_liked };
      }

      const reverseMatches = await base44.entities.Match.filter({
        user1_id: targetUserId,
        user2_id: currentUser.id
      });

      if (reverseMatches.length > 0) {
        const match = reverseMatches[0];
        const isMatched = liked && match.user1_liked;
        await base44.entities.Match.update(match.id, {
          user2_liked: liked,
          matched: isMatched,
          matched_at: isMatched ? new Date().toISOString() : undefined
        });
        return { matched: isMatched };
      }

      await base44.entities.Match.create({
        user1_id: currentUser.id,
        user2_id: targetUserId,
        user1_liked: liked,
        user2_liked: false,
        matched: false
      });

      return { matched: false };
    },
    onSuccess: (data) => {
      if (data.matched) {
        alert("🎉 Это матч! Перейдите в раздел Матчи для общения");
      }
      setCurrentIndex(prev => prev + 1);
      setCurrentPhotoIndex(0);
      queryClient.invalidateQueries(['potentialMatches']);
    }
  });

  const handleSwipe = (liked) => {
    if (potentialMatches.length === 0) return;
    const currentProfile = potentialMatches[currentIndex];
    swipeMutation.mutate({ targetUserId: currentProfile.user_id, liked });
  };

  const nextPhoto = () => {
    const currentProfile = potentialMatches[currentIndex];
    if (currentProfile?.photos && currentPhotoIndex < currentProfile.photos.length - 1) {
      setCurrentPhotoIndex(prev => prev + 1);
    }
  };

  const prevPhoto = () => {
    if (currentPhotoIndex > 0) {
      setCurrentPhotoIndex(prev => prev - 1);
    }
  };

  if (isLoading || !userProfile) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-pink-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  if (!potentialMatches || potentialMatches.length === 0 || currentIndex >= potentialMatches.length) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
        <div className="text-center space-y-4">
          <Heart className="w-24 h-24 mx-auto text-pink-300" />
          <h2 className="text-2xl font-bold text-gray-900">Нет новых профилей</h2>
          <p className="text-gray-600 max-w-md">
            Мы показали вам всех доступных пользователей в вашем регионе. 
            Попробуйте расширить критерии поиска или вернитесь позже!
          </p>
        </div>
        <Button
          onClick={() => navigate(createPageUrl("Matches"))}
          className="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
        >
          Перейти к матчам
        </Button>
      </div>
    );
  }

  const currentProfile = potentialMatches[currentIndex];
  const currentPhoto = currentProfile.photos?.[currentPhotoIndex] || currentProfile.photos?.[0];
  const hasMultiplePhotos = currentProfile.photos && currentProfile.photos.length > 1;

  return (
    <div className="max-w-2xl mx-auto">
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card className="overflow-hidden border-none shadow-2xl bg-white">
            {/* Photo Gallery */}
            <div className="relative h-96 md:h-[500px] bg-gradient-to-br from-pink-100 to-purple-100 group">
              {currentPhoto ? (
                <>
                  <img
                    src={currentPhoto}
                    alt={currentProfile.display_name}
                    className="w-full h-full object-cover"
                  />
                  
                  {/* Photo Navigation */}
                  {hasMultiplePhotos && (
                    <>
                      {/* Photo Indicators */}
                      <div className="absolute top-4 left-0 right-0 flex gap-1 px-4">
                        {currentProfile.photos.map((_, index) => (
                          <div
                            key={index}
                            className={`flex-1 h-1 rounded-full transition-all ${
                              index === currentPhotoIndex
                                ? 'bg-white'
                                : 'bg-white/40'
                            }`}
                          />
                        ))}
                      </div>

                      {/* Navigation Buttons */}
                      {currentPhotoIndex > 0 && (
                        <button
                          onClick={prevPhoto}
                          className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-gray-900 p-3 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <ChevronLeft className="w-6 h-6" />
                        </button>
                      )}
                      
                      {currentPhotoIndex < currentProfile.photos.length - 1 && (
                        <button
                          onClick={nextPhoto}
                          className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-gray-900 p-3 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <ChevronRight className="w-6 h-6" />
                        </button>
                      )}

                      {/* Photo Counter */}
                      <div className="absolute bottom-4 right-4 bg-black/60 text-white px-3 py-1 rounded-full text-sm flex items-center gap-1">
                        <ImageIcon className="w-4 h-4" />
                        {currentPhotoIndex + 1} / {currentProfile.photos.length}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Heart className="w-24 h-24 text-pink-300" />
                </div>
              )}

              {/* Gradient Overlay */}
              <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-black/60 to-transparent" />
              
              {/* Basic Info Overlay */}
              <div className="absolute bottom-6 left-6 right-6 text-white">
                <h2 className="text-3xl font-bold mb-2">{currentProfile.display_name}, {currentProfile.age}</h2>
                <p className="flex items-center gap-2 text-white/90">
                  <MapPin className="w-4 h-4" />
                  {currentProfile.location}
                </p>
              </div>

              {/* Info Button */}
              <button
                onClick={() => setShowDetails(!showDetails)}
                className="absolute top-6 right-6 bg-white/90 hover:bg-white text-gray-900 p-3 rounded-full shadow-lg transition-all"
              >
                <Info className="w-5 h-5" />
              </button>
            </div>

            {/* Details Section */}
            <AnimatePresence>
              {showDetails && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-6 space-y-4 bg-gradient-to-b from-white to-pink-50">
                    {currentProfile.bio && (
                      <div>
                        <h3 className="font-semibold text-gray-900 mb-2">О себе</h3>
                        <p className="text-gray-700">{currentProfile.bio}</p>
                      </div>
                    )}

                    {currentProfile.interests && currentProfile.interests.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-gray-900 mb-2">Интересы</h3>
                        <div className="flex flex-wrap gap-2">
                          {currentProfile.interests.map((interest, index) => (
                            <Badge key={index} variant="secondary" className="bg-pink-100 text-pink-700">
                              {interest}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {currentProfile.loved !== undefined && currentProfile.loved > 0 && (
                      <div>
                        <h3 className="font-semibold text-gray-900 mb-2">Loved</h3>
                        <div className="flex items-center gap-2">
                          <Heart className="w-4 h-4 text-pink-600 fill-pink-600" />
                          <span className="text-gray-700">{currentProfile.loved} relationships</span>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Action Buttons */}
            <div className="p-6 flex items-center justify-center gap-6 bg-white">
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => handleSwipe(false)}
                disabled={swipeMutation.isPending}
                className="w-16 h-16 rounded-full bg-white border-2 border-red-400 text-red-500 hover:bg-red-50 flex items-center justify-center shadow-lg transition-all disabled:opacity-50"
              >
                <X className="w-8 h-8" />
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => handleSwipe(true)}
                disabled={swipeMutation.isPending}
                className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-500 to-purple-500 text-white hover:from-pink-600 hover:to-purple-600 flex items-center justify-center shadow-xl transition-all disabled:opacity-50"
              >
                <Heart className="w-10 h-10 fill-white" />
              </motion.button>
            </div>
          </Card>
        </motion.div>
      </AnimatePresence>

      {/* Progress Indicator */}
      <div className="mt-6 text-center text-sm text-gray-500">
        {currentIndex + 1} / {potentialMatches.length} профилей
      </div>
    </div>
  );
}