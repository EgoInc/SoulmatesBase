import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Heart, MessageCircle, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { motion } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Matches() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);

  useEffect(() => {
    loadCurrentUser();
  }, []);

  const loadCurrentUser = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);
      
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      if (profiles.length > 0) {
        setUserProfile(profiles[0]);
        
        // Load couple if user is in a couple
        if (profiles[0].couple_id) {
          const couples = await base44.entities.Couple.filter({ id: profiles[0].couple_id });
          if (couples.length > 0) {
            setCouple(couples[0]);
          }
        }
      }
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  // Individual matches (for single users)
  const { data: individualMatches = [], isLoading: individualLoading } = useQuery({
    queryKey: ['individualMatches', userProfile?.user_id],
    queryFn: async () => {
      if (!userProfile || userProfile.status === "in_couple") return [];
      
      const matches1 = await base44.entities.Match.filter({
        user1_id: userProfile.user_id,
        matched: true
      });
      
      const matches2 = await base44.entities.Match.filter({
        user2_id: userProfile.user_id,
        matched: true
      });
      
      const allMatches = [...matches1, ...matches2];
      
      const enrichedMatches = await Promise.all(
        allMatches.map(async (match) => {
          const partnerId = match.user1_id === userProfile.user_id ? match.user2_id : match.user1_id;
          const partnerProfiles = await base44.entities.UserProfile.filter({ user_id: partnerId });
          
          const messages = await base44.entities.Message.filter({ match_id: match.id });
          const lastMessage = messages.sort((a, b) => 
            new Date(b.created_date) - new Date(a.created_date)
          )[0];
          
          return {
            ...match,
            partner: partnerProfiles[0] || null,
            lastMessage,
            matchType: 'individual'
          };
        })
      );
      
      return enrichedMatches.filter(m => m.partner).sort((a, b) => {
        const dateA = a.lastMessage?.created_date || a.matched_at;
        const dateB = b.lastMessage?.created_date || b.matched_at;
        return new Date(dateB) - new Date(dateA);
      });
    },
    enabled: !!userProfile && userProfile.status !== "in_couple"
  });

  // Couple matches (for couples)
  const { data: coupleMatches = [], isLoading: coupleLoading } = useQuery({
    queryKey: ['coupleMatches', couple?.id],
    queryFn: async () => {
      if (!couple) return [];
      
      const matches1 = await base44.entities.Match.filter({
        user1_id: couple.id,
        matched: true
      });
      
      const matches2 = await base44.entities.Match.filter({
        user2_id: couple.id,
        matched: true
      });
      
      const allMatches = [...matches1, ...matches2];
      
      const enrichedMatches = await Promise.all(
        allMatches.map(async (match) => {
          const partnerCoupleId = match.user1_id === couple.id ? match.user2_id : match.user1_id;
          const partnerCouples = await base44.entities.Couple.filter({ id: partnerCoupleId });
          
          const messages = await base44.entities.Message.filter({ match_id: match.id });
          const lastMessage = messages.sort((a, b) => 
            new Date(b.created_date) - new Date(a.created_date)
          )[0];
          
          return {
            ...match,
            partnerCouple: partnerCouples[0] || null,
            lastMessage,
            matchType: 'couple'
          };
        })
      );
      
      return enrichedMatches.filter(m => m.partnerCouple).sort((a, b) => {
        const dateA = a.lastMessage?.created_date || a.matched_at;
        const dateB = b.lastMessage?.created_date || b.matched_at;
        return new Date(dateB) - new Date(dateA);
      });
    },
    enabled: !!couple
  });

  const handleCoupleProposal = async (match) => {
    const confirmed = window.confirm(`Предложить ${match.partner.display_name} создать пару?`);
    if (!confirmed) return;
    
    try {
      await base44.entities.Match.update(match.id, {
        couple_proposed: true,
        proposed_by: userProfile.user_id
      });
      
      alert("Предложение отправлено! Ждите ответа в чате.");
    } catch (error) {
      console.error("Error proposing couple:", error);
    }
  };

  const isLoading = individualLoading || coupleLoading;
  const hasMatches = individualMatches.length > 0 || coupleMatches.length > 0;

  if (isLoading || !userProfile) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  if (!hasMatches) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <Card className="p-8 text-center max-w-md border-none shadow-xl">
          <MessageCircle className="w-16 h-16 mx-auto mb-4 text-pink-500" />
          <h2 className="text-2xl font-bold mb-2">Пока нет матчей</h2>
          <p className="text-gray-600 mb-4">
            {userProfile.status === "in_couple" 
              ? "Найдите другие пары в разделе поиска!"
              : "Продолжайте смотреть анкеты, чтобы найти свою половинку!"}
          </p>
          <Button 
            onClick={() => navigate(createPageUrl(userProfile.status === "in_couple" ? "CoupleSearch" : "Discover"))}
            className="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
          >
            <Heart className="w-4 h-4 mr-2" />
            {userProfile.status === "in_couple" ? "Искать пары" : "Искать партнера"}
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Матчи</h1>
          <p className="text-gray-600 mt-1">
            {userProfile.status === "in_couple" 
              ? `У вас ${coupleMatches.length} ${coupleMatches.length === 1 ? 'матч' : 'матчей'} с другими парами`
              : `У вас ${individualMatches.length} ${individualMatches.length === 1 ? 'матч' : 'матчей'}`}
          </p>
        </div>
      </div>

      {userProfile.status === "in_couple" ? (
        // Couple matches view
        <div className="grid gap-4">
          {coupleMatches.map((match, index) => (
            <motion.div
              key={match.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="overflow-hidden hover:shadow-lg transition-shadow border-none shadow-md">
                <CardContent className="p-0">
                  <div className="flex items-center gap-4 p-4">
                    {/* Photo */}
                    <div className="relative flex-shrink-0">
                      {match.partnerCouple.couple_photo ? (
                        <img
                          src={match.partnerCouple.couple_photo}
                          alt={match.partnerCouple.couple_name}
                          className="w-20 h-20 rounded-full object-cover border-4 border-pink-100"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center border-4 border-pink-100">
                          <Heart className="w-8 h-8 text-pink-500" />
                        </div>
                      )}
                      <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-green-500 rounded-full border-2 border-white" />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-lg font-semibold truncate">
                          {match.partnerCouple.couple_name}
                        </h3>
                        <Badge className="bg-purple-100 text-purple-700">
                          <Users className="w-3 h-3 mr-1" />
                          Пара
                        </Badge>
                      </div>
                      
                      {match.lastMessage ? (
                        <p className="text-sm text-gray-600 truncate">
                          {match.lastMessage.content}
                        </p>
                      ) : (
                        <p className="text-sm text-pink-500">
                          💕 Новый матч! Напишите первыми
                        </p>
                      )}
                      
                      {match.partnerCouple.relationship_start && (
                        <p className="text-xs text-gray-500 mt-1">
                          Вместе {Math.floor((new Date() - new Date(match.partnerCouple.relationship_start)) / (1000 * 60 * 60 * 24))} дней
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col gap-2">
                      <Button
                        size="sm"
                        onClick={() => navigate(createPageUrl(`Chat?matchId=${match.id}`))}
                        className="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                      >
                        <MessageCircle className="w-4 h-4 mr-2" />
                        Чат
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      ) : (
        // Individual matches view
        <div className="grid gap-4">
          {individualMatches.map((match, index) => (
            <motion.div
              key={match.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="overflow-hidden hover:shadow-lg transition-shadow border-none shadow-md">
                <CardContent className="p-0">
                  <div className="flex items-center gap-4 p-4">
                    {/* Photo */}
                    <div className="relative flex-shrink-0">
                      {match.partner.photos && match.partner.photos.length > 0 ? (
                        <img
                          src={match.partner.photos[0]}
                          alt={match.partner.display_name}
                          className="w-20 h-20 rounded-full object-cover border-4 border-pink-100"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center border-4 border-pink-100">
                          <Heart className="w-8 h-8 text-pink-500" />
                        </div>
                      )}
                      <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-green-500 rounded-full border-2 border-white" />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-lg font-semibold truncate">
                          {match.partner.display_name}, {match.partner.age}
                        </h3>
                        {match.couple_proposed && (
                          <Badge className="bg-purple-100 text-purple-700">
                            <Users className="w-3 h-3 mr-1" />
                            Пара?
                          </Badge>
                        )}
                      </div>
                      
                      {match.lastMessage ? (
                        <p className="text-sm text-gray-600 truncate">
                          {match.lastMessage.content}
                        </p>
                      ) : (
                        <p className="text-sm text-pink-500">
                          💕 Новый матч! Напишите первым
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col gap-2">
                      <Button
                        size="sm"
                        onClick={() => navigate(createPageUrl(`Chat?matchId=${match.id}`))}
                        className="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                      >
                        <MessageCircle className="w-4 h-4 mr-2" />
                        Чат
                      </Button>
                      
                      {!match.couple_proposed && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCoupleProposal(match)}
                          className="border-purple-300 text-purple-600 hover:bg-purple-50"
                        >
                          <Users className="w-4 h-4 mr-2" />
                          Стать парой
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}