import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Users, Search, Heart, UserPlus, Check, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Friends() {
  const queryClient = useQueryClient();
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("friends");

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const user = await base44.auth.me();
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      
      if (profiles.length > 0) {
        setUserProfile(profiles[0]);
        
        if (profiles[0].couple_id) {
          const couples = await base44.entities.Couple.filter({ id: profiles[0].couple_id });
          if (couples.length > 0) {
            setCouple(couples[0]);
          }
        }
      }
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const { data: searchResults = [], isLoading: searchLoading } = useQuery({
    queryKey: ['coupleSearch', searchQuery],
    queryFn: async () => {
      if (!searchQuery || searchQuery.length < 2) return [];
      
      const allCouples = await base44.entities.Couple.filter({ 
        status: "active",
        visible_in_search: true 
      });
      
      return allCouples
        .filter(c => c.id !== couple?.id)
        .filter(c => c.couple_name.toLowerCase().includes(searchQuery.toLowerCase()))
        .slice(0, 10);
    },
    enabled: activeTab === "search" && searchQuery.length >= 2
  });

  const { data: friendships = [] } = useQuery({
    queryKey: ['friendships', couple?.id],
    queryFn: async () => {
      const sent = await base44.entities.Friendship.filter({ 
        requester_id: couple.id,
        requester_type: "couple"
      });
      
      const received = await base44.entities.Friendship.filter({ 
        receiver_id: couple.id,
        receiver_type: "couple"
      });
      
      return [...sent, ...received];
    },
    enabled: !!couple?.id
  });

  const sendFriendRequestMutation = useMutation({
    mutationFn: async (targetCoupleId) => {
      return await base44.entities.Friendship.create({
        requester_id: couple.id,
        requester_type: "couple",
        receiver_id: targetCoupleId,
        receiver_type: "couple",
        status: "pending"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['friendships']);
    }
  });

  const respondToRequestMutation = useMutation({
    mutationFn: async ({ friendshipId, accept }) => {
      return await base44.entities.Friendship.update(friendshipId, {
        status: accept ? "accepted" : "rejected",
        accepted_at: accept ? new Date().toISOString() : null
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['friendships']);
    }
  });

  const acceptedFriends = friendships.filter(f => f.status === "accepted");
  const pendingRequests = friendships.filter(f => 
    f.status === "pending" && f.receiver_id === couple?.id
  );
  const sentRequests = friendships.filter(f => 
    f.status === "pending" && f.requester_id === couple?.id
  );

  const isFriend = (coupleId) => {
    return friendships.some(f => 
      f.status === "accepted" && 
      (f.requester_id === coupleId || f.receiver_id === coupleId)
    );
  };

  const hasPendingRequest = (coupleId) => {
    return friendships.some(f => 
      f.status === "pending" && 
      ((f.requester_id === couple?.id && f.receiver_id === coupleId) ||
       (f.receiver_id === couple?.id && f.requester_id === coupleId))
    );
  };

  if (!couple) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <Card className="p-8 text-center max-w-md border-none shadow-xl">
          <Users className="w-16 h-16 mx-auto mb-4 text-pink-500" />
          <h2 className="text-2xl font-bold mb-2">Только для пар</h2>
          <p className="text-gray-600">
            Функция поиска друзей доступна только парам
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Друзья</h1>
          <p className="text-gray-600 mt-1">
            {acceptedFriends.length} друзей • {pendingRequests.length} запросов
          </p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3 max-w-md">
          <TabsTrigger value="friends">Друзья</TabsTrigger>
          <TabsTrigger value="requests">Запросы {pendingRequests.length > 0 && `(${pendingRequests.length})`}</TabsTrigger>
          <TabsTrigger value="search">Поиск</TabsTrigger>
        </TabsList>

        {/* Friends Tab */}
        <TabsContent value="friends" className="space-y-4">
          {acceptedFriends.length > 0 ? (
            <div className="grid md:grid-cols-2 gap-4">
              <AnimatePresence>
                {acceptedFriends.map((friendship, index) => (
                  <motion.div
                    key={friendship.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card className="border-none shadow-lg hover:shadow-xl transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-center gap-4">
                          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center">
                            <Heart className="w-8 h-8 text-pink-500 fill-pink-500" />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-lg">
                              Пара {friendship.requester_id === couple.id ? friendship.receiver_id : friendship.requester_id}
                            </h3>
                            <p className="text-sm text-gray-500">
                              Друзья с {friendship.accepted_at ? new Date(friendship.accepted_at).toLocaleDateString('ru-RU') : ''}
                            </p>
                          </div>
                          <Button size="sm" variant="outline">
                            Написать
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <Card className="border-none shadow-xl p-12 text-center">
              <Users className="w-16 h-16 mx-auto mb-4 text-pink-500" />
              <h2 className="text-2xl font-bold mb-2">Пока нет друзей</h2>
              <p className="text-gray-600 mb-4">
                Найдите другие пары в разделе "Поиск"
              </p>
              <Button onClick={() => setActiveTab("search")} className="bg-gradient-to-r from-pink-500 to-purple-500">
                Искать пары
              </Button>
            </Card>
          )}
        </TabsContent>

        {/* Requests Tab */}
        <TabsContent value="requests" className="space-y-4">
          {pendingRequests.length > 0 ? (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Входящие запросы</h2>
              <div className="grid gap-4">
                {pendingRequests.map((friendship) => (
                  <Card key={friendship.id} className="border-2 border-purple-200 shadow-lg">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-200 to-pink-200 flex items-center justify-center">
                            <Heart className="w-8 h-8 text-purple-500 fill-purple-500" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-lg">Пара {friendship.requester_id}</h3>
                            <p className="text-sm text-gray-500">Хотят добавить вас в друзья</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => respondToRequestMutation.mutate({ 
                              friendshipId: friendship.id, 
                              accept: true 
                            })}
                            className="bg-green-500 hover:bg-green-600"
                          >
                            <Check className="w-4 h-4 mr-2" />
                            Принять
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => respondToRequestMutation.mutate({ 
                              friendshipId: friendship.id, 
                              accept: false 
                            })}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ) : (
            <Card className="border-none shadow-xl p-12 text-center">
              <Users className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              <h2 className="text-2xl font-bold mb-2">Нет запросов</h2>
              <p className="text-gray-600">
                У вас пока нет входящих запросов в друзья
              </p>
            </Card>
          )}

          {sentRequests.length > 0 && (
            <div className="space-y-4 mt-6">
              <h2 className="text-lg font-semibold">Отправленные запросы</h2>
              <div className="grid md:grid-cols-2 gap-4">
                {sentRequests.map((friendship) => (
                  <Card key={friendship.id} className="border-none shadow-md bg-gray-50">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-200 to-gray-300 flex items-center justify-center">
                          <Heart className="w-6 h-6 text-gray-500" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold">Пара {friendship.receiver_id}</h3>
                          <Badge variant="secondary" className="bg-yellow-100 text-yellow-700">
                            Ожидание
                          </Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Search Tab */}
        <TabsContent value="search" className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск пар..."
              className="pl-10"
            />
          </div>

          {searchQuery.length >= 2 && (
            <div className="grid md:grid-cols-2 gap-4">
              <AnimatePresence>
                {searchResults.map((searchedCouple, index) => (
                  <motion.div
                    key={searchedCouple.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card className="border-none shadow-lg hover:shadow-xl transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-start gap-4">
                          {searchedCouple.couple_photo ? (
                            <img
                              src={searchedCouple.couple_photo}
                              alt={searchedCouple.couple_name}
                              className="w-16 h-16 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center flex-shrink-0">
                              <Heart className="w-8 h-8 text-pink-500 fill-pink-500" />
                            </div>
                          )}
                          
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-lg mb-1">{searchedCouple.couple_name}</h3>
                            {searchedCouple.couple_bio && (
                              <p className="text-sm text-gray-600 line-clamp-2 mb-2">
                                {searchedCouple.couple_bio}
                              </p>
                            )}
                            {searchedCouple.interests && searchedCouple.interests.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {searchedCouple.interests.slice(0, 3).map((interest, idx) => (
                                  <Badge key={idx} variant="secondary" className="text-xs bg-pink-100 text-pink-700">
                                    {interest}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                          
                          <Button
                            size="sm"
                            onClick={() => sendFriendRequestMutation.mutate(searchedCouple.id)}
                            disabled={isFriend(searchedCouple.id) || hasPendingRequest(searchedCouple.id)}
                            className={
                              isFriend(searchedCouple.id) 
                                ? "bg-green-500" 
                                : hasPendingRequest(searchedCouple.id)
                                ? "bg-yellow-500"
                                : "bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                            }
                          >
                            {isFriend(searchedCouple.id) ? (
                              <><Check className="w-4 h-4 mr-2" />Друзья</>
                            ) : hasPendingRequest(searchedCouple.id) ? (
                              "Отправлено"
                            ) : (
                              <><UserPlus className="w-4 h-4 mr-2" />Добавить</>
                            )}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>

              {searchResults.length === 0 && searchQuery.length >= 2 && !searchLoading && (
                <div className="col-span-2 text-center py-12">
                  <p className="text-gray-500">Пары не найдены</p>
                </div>
              )}
            </div>
          )}

          {searchQuery.length < 2 && (
            <Card className="border-none shadow-xl p-12 text-center">
              <Search className="w-16 h-16 mx-auto mb-4 text-pink-500" />
              <h2 className="text-2xl font-bold mb-2">Найдите друзей</h2>
              <p className="text-gray-600">
                Введите название пары для поиска
              </p>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}