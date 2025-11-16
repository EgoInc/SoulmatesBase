
import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Send, Heart, Users, Check, MoreVertical, UserCircle, HeartCrack, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function Chat() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef(null);
  
  const urlParams = new URLSearchParams(window.location.search);
  const matchId = urlParams.get('matchId') || urlParams.get('matchid');
  
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null); // Added state
  const [message, setMessage] = useState("");
  const [showBreakDialog, setShowBreakDialog] = useState(false);
  const [isCoupleChat, setIsCoupleChat] = useState(false); // Added state

  useEffect(() => {
    loadCurrentUser();
  }, []);

  useEffect(() => {
    // Scroll to bottom when messages change
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]); // Add messages as a dependency to scroll on new messages

  const loadCurrentUser = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);
      
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      if (profiles.length > 0) {
        setUserProfile(profiles[0]);
        
        // Check if user is in a couple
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

  const { data: match, isLoading: matchLoading } = useQuery({
    queryKey: ['match', matchId, userProfile?.id, couple?.id], // Add couple.id to query key to react to couple changes
    queryFn: async () => {
      if (!matchId || !userProfile) return null; // userProfile is required to determine chat context
      
      const matches = await base44.entities.Match.filter({ id: matchId });
      if (matches.length === 0) return null;
      
      const matchData = matches[0];
      
      // Determine if this is a couple match or individual match
      // A match is a couple chat if either matchData's user1_id or user2_id refers to the current user's couple_id
      const isCurrentCoupleInMatch = couple && (matchData.user1_id === couple.id || matchData.user2_id === couple.id);
      setIsCoupleChat(isCurrentCoupleInMatch);
      
      if (isCurrentCoupleInMatch) {
        // Couple to couple chat
        // Identify the partner couple's ID
        const partnerCoupleId = matchData.user1_id === couple.id ? matchData.user2_id : matchData.user1_id;
        const partnerCouples = await base44.entities.Couple.filter({ id: partnerCoupleId });
        
        return {
          ...matchData,
          partnerCouple: partnerCouples[0] || null
        };
      } else {
        // Individual to individual chat
        // Identify the partner's user ID
        const partnerId = matchData.user1_id === userProfile.user_id ? matchData.user2_id : matchData.user1_id;
        const partnerProfiles = await base44.entities.UserProfile.filter({ user_id: partnerId });
        
        return {
          ...matchData,
          partner: partnerProfiles[0] || null
        };
      }
    },
    enabled: !!matchId && !!userProfile, // Enable query only when matchId and userProfile are available
    refetchInterval: 3000
  });

  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ['messages', matchId],
    queryFn: async () => {
      if (!matchId) return [];
      const msgs = await base44.entities.Message.filter({ match_id: matchId });
      return msgs.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
    },
    enabled: !!matchId,
    refetchInterval: 2000
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (content) => {
      // Sender ID is couple.id if it's a couple chat, otherwise userProfile.user_id
      const senderId = isCoupleChat && couple ? couple.id : userProfile.user_id;
      return await base44.entities.Message.create({
        match_id: matchId,
        sender_id: senderId,
        content
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['messages', matchId]);
      setMessage("");
      setTimeout(() => {
        if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
        }
      }, 100);
    }
  });

  const proposeCoupleMutation = useMutation({
    mutationFn: async () => {
      // This action is only relevant for individual chats
      if (isCoupleChat || !userProfile) throw new Error("Couple proposal not allowed in couple chat or without user profile.");
      return await base44.entities.Match.update(matchId, {
        couple_proposed: true,
        proposed_by: userProfile.user_id
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['match', matchId]);
      sendMessageMutation.mutate(`💕 Предлагает создать пару! Готовы начать отношения вместе?`);
    }
  });

  const breakMatchMutation = useMutation({
    mutationFn: async () => {
      // This action is only relevant for individual chats
      if (isCoupleChat) throw new Error("Breaking match not allowed in couple chat.");
      await base44.entities.Match.update(matchId, {
        matched: false // Marks the match as inactive
      });
    },
    onSuccess: () => {
      navigate(createPageUrl("Matches"));
    }
  });

  const handleCreateCouple = async () => {
    // This logic only applies to individual matches, and if the current user is not already in a couple.
    if (isCoupleChat || !match?.partner || !userProfile || couple) return; 

    const confirmed = window.confirm(`Создать пару с ${match.partner.display_name}?`);
    if (!confirmed) return;
    
    try {
      const newCouple = await base44.entities.Couple.create({
        user1_id: userProfile.user_id,
        user2_id: match.partner.user_id,
        couple_name: `${userProfile.display_name} и ${match.partner.display_name}`,
        status: "active",
        confirmed_by_user1: true,
        confirmed_by_user2: true,
        relationship_start: new Date().toISOString().split('T')[0]
      });
      
      await base44.entities.UserProfile.update(userProfile.id, {
        status: "in_couple",
        couple_id: newCouple.id
      });
      
      const partnerProfiles = await base44.entities.UserProfile.filter({ user_id: match.partner.user_id });
      if (partnerProfiles.length > 0) {
        await base44.entities.UserProfile.update(partnerProfiles[0].id, {
          status: "in_couple",
          couple_id: newCouple.id
        });
      }
      
      // Invalidate the individual match after couple formation
      await base44.entities.Match.update(matchId, {
        matched: false, // Mark the individual match as no longer active
        status: 'couple_formed' // Optional: add a status for historical context
      });

      await base44.entities.Message.create({
        match_id: matchId, // Messages can still be tied to the original match ID
        sender_id: "system",
        content: `🎉 ${userProfile.display_name} и ${match.partner.display_name} теперь пара! Поздравляем! ❤️`
      });
      
      navigate(createPageUrl("CoupleProfile")); // Redirect to a couple profile page or similar
    } catch (error) {
      console.error("Error creating couple:", error);
      alert("Ошибка при создании пары. Попробуйте снова.");
    }
  };

  const handleSend = () => {
    if (!message.trim()) return;
    sendMessageMutation.mutate(message);
  };

  const handleViewProfile = () => {
    if (isCoupleChat) {
      // Logic for viewing couple profile (to be implemented)
      console.log("Navigating to couple profile is not yet implemented.");
      // Example: navigate(createPageUrl(`CoupleProfile?coupleId=${chatPartner.id}`));
      return;
    } else if (match?.partner?.user_id) {
      navigate(createPageUrl(`Profile?userId=${match.partner.user_id}`));
    }
  };

  const handleProposeCouple = () => {
    // Only allow proposing couple if it's an individual chat and not already proposed
    if (isCoupleChat || !match?.partner || match.couple_proposed) return; 
    const confirmed = window.confirm(`Предложить ${match.partner.display_name} создать пару?`);
    if (confirmed) {
      proposeCoupleMutation.mutate();
    }
  };

  const handleBreakMatch = () => {
    // Only allow breaking match if it's an individual chat
    if (isCoupleChat) return;
    setShowBreakDialog(true);
  };

  if (!matchId) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <Card className="p-8 text-center">
          <Heart className="w-16 h-16 mx-auto mb-4 text-pink-500" />
          <h2 className="text-2xl font-bold mb-2">Матч не найден</h2>
          <Button onClick={() => navigate(createPageUrl("Matches"))}>
            Вернуться к матчам
          </Button>
        </Card>
      </div>
    );
  }

  // Show loading indicator until userProfile, match, and messages are loaded
  if (matchLoading || messagesLoading || !userProfile || (matchId && !match && !matchLoading)) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  // Check if a valid partner (individual or couple) exists
  if (!match || (!match.partner && !match.partnerCouple)) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <Card className="p-8 text-center">
          <Heart className="w-16 h-16 mx-auto mb-4 text-gray-400" />
          <h2 className="text-2xl font-bold mb-2">Матч не найден</h2>
          <p className="text-gray-600 mb-4">Этот матч больше недоступен</p>
          <Button onClick={() => navigate(createPageUrl("Matches"))}>
            Вернуться к матчам
          </Button>
        </Card>
      </div>
    );
  }

  // Dynamically determine chat partner information
  const chatPartner = isCoupleChat ? match.partnerCouple : match.partner;
  const chatPartnerName = isCoupleChat 
    ? (chatPartner?.couple_name || 'Неизвестная пара') 
    : (chatPartner?.display_name ? `${chatPartner.display_name}, ${chatPartner.age}` : 'Неизвестный пользователь');
  const chatPartnerPhoto = isCoupleChat 
    ? (chatPartner?.couple_photo) 
    : (chatPartner?.photos && chatPartner.photos.length > 0 ? chatPartner.photos[0] : null);

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-12rem)] flex flex-col">
      {/* Header */}
      <Card className="mb-4 border-none shadow-lg">
        <CardHeader className="p-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(createPageUrl("Matches"))}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            
            <button
              onClick={handleViewProfile} // Uses the conditional handler
              className="flex items-center gap-3 flex-1 hover:bg-gray-50 rounded-lg p-2 transition-colors"
            >
              {chatPartnerPhoto ? (
                <img
                  src={chatPartnerPhoto}
                  alt={chatPartnerName}
                  className="w-12 h-12 rounded-full object-cover border-2 border-pink-200"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center">
                  {isCoupleChat ? ( // Different icon for couple chat
                    <Users className="w-6 h-6 text-purple-500" />
                  ) : (
                    <Heart className="w-6 h-6 text-pink-500" />
                  )}
                </div>
              )}
              
              <div className="flex-1 text-left">
                <h2 className="font-semibold text-lg flex items-center gap-2">
                  {chatPartnerName}
                  {isCoupleChat && ( // Show 'Пара' badge for couple chats
                    <Badge className="bg-purple-100 text-purple-700">
                      <Users className="w-3 h-3 mr-1" />
                      Пара
                    </Badge>
                  )}
                </h2>
                <p className="text-sm text-gray-500">В сети</p>
              </div>
            </button>

            {/* Couple Proposal Badge (only for individual chats) */}
            {!isCoupleChat && match.couple_proposed && (
              <Badge className="bg-purple-100 text-purple-700">
                <Users className="w-4 h-4 mr-1" />
                Предложение пары
              </Badge>
            )}

            {/* Menu (only for individual chats) */}
            {!isCoupleChat && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreVertical className="w-5 h-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem onClick={handleViewProfile}>
                    <UserCircle className="w-4 h-4 mr-2" />
                    Просмотреть профиль
                  </DropdownMenuItem>
                  
                  {!match.couple_proposed && ( // Only show if couple not yet proposed
                    <DropdownMenuItem onClick={handleProposeCouple}>
                      <Users className="w-4 h-4 mr-2" />
                      Предложить стать парой
                    </DropdownMenuItem>
                  )}
                  
                  <DropdownMenuSeparator />
                  
                  <DropdownMenuItem 
                    onClick={handleBreakMatch}
                    className="text-red-600 focus:text-red-600"
                  >
                    <HeartCrack className="w-4 h-4 mr-2" />
                    Разорвать матч
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </CardHeader>
      </Card>

      {/* Messages */}
      <Card className="flex-1 mb-4 border-none shadow-lg overflow-hidden flex flex-col">
        <CardContent className="flex-1 overflow-y-auto p-4 space-y-3">
          <AnimatePresence initial={false}>
            {messages.map((msg) => {
              // Determine sender ID based on chat type
              const currentSenderId = isCoupleChat && couple ? couple.id : userProfile?.user_id;
              const isOwn = msg.sender_id === currentSenderId;
              const isSystem = msg.sender_id === "system";
              
              if (isSystem) {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex justify-center my-4"
                  >
                    <div className="bg-purple-100 text-purple-700 px-4 py-2 rounded-full text-sm font-medium max-w-md text-center">
                      {msg.content}
                    </div>
                  </motion.div>
                );
              }
              
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[70%] px-4 py-2 rounded-2xl ${
                      isOwn
                        ? 'bg-gradient-to-r from-pink-500 to-purple-500 text-white rounded-br-sm'
                        : 'bg-gray-100 text-gray-900 rounded-bl-sm'
                    }`}
                  >
                    <p className="break-words">{msg.content}</p>
                    <p className={`text-xs mt-1 ${isOwn ? 'text-pink-100' : 'text-gray-500'}`}>
                      {new Date(msg.created_date).toLocaleTimeString('ru-RU', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
          <div ref={messagesEndRef} />
        </CardContent>
      </Card>

      {/* Couple Proposal Banner (only for individual chats) */}
      {!isCoupleChat && match.couple_proposed && match.proposed_by !== userProfile?.user_id && (
        <Card className="mb-4 border-2 border-purple-300 bg-purple-50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Users className="w-8 h-8 text-purple-600" />
                <div>
                  <h3 className="font-semibold text-purple-900">
                    {chatPartner?.display_name} предлагает создать пару
                  </h3>
                  <p className="text-sm text-purple-700">
                    Вы готовы начать отношения?
                  </p>
                </div>
              </div>
              <Button
                onClick={handleCreateCouple}
                className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
              >
                <Check className="w-4 h-4 mr-2" />
                Принять
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Input */}
      <Card className="border-none shadow-lg">
        <CardContent className="p-4">
          <div className="flex gap-3">
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Напишите сообщение..."
              className="flex-1"
            />
            <Button
              onClick={handleSend}
              disabled={!message.trim() || sendMessageMutation.isPending}
              className="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
            >
              <Send className="w-5 h-5" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Break Match Dialog (only for individual chats, implicitly shown via handleBreakMatch) */}
      <AlertDialog open={showBreakDialog} onOpenChange={setShowBreakDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Разорвать матч?</AlertDialogTitle>
            <AlertDialogDescription>
              Вы уверены, что хотите разорвать матч с {match.partner?.display_name}? 
              Вы больше не сможете писать друг другу, и матч исчезнет из списка.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => breakMatchMutation.mutate()}
              className="bg-red-500 hover:bg-red-600"
            >
              Разорвать
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
