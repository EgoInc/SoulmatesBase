import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { BookOpen, MapPin, Camera, Plus, Map as MapIcon, Award, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const ENTRY_TYPES = [
  { value: "first_date", label: "Первое свидание", icon: "💕", color: "bg-pink-100 text-pink-700" },
  { value: "trip", label: "Путешествие", icon: "✈️", color: "bg-blue-100 text-blue-700" },
  { value: "anniversary", label: "Годовщина", icon: "🎂", color: "bg-purple-100 text-purple-700" },
  { value: "checkin", label: "Чекин", icon: "📍", color: "bg-green-100 text-green-700" },
  { value: "quest", label: "Квест", icon: "🎯", color: "bg-orange-100 text-orange-700" },
  { value: "special", label: "Особое", icon: "⭐", color: "bg-yellow-100 text-yellow-700" }
];

export default function LovePassport() {
  const queryClient = useQueryClient();
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    entry_date: new Date().toISOString().split('T')[0],
    photos: [],
    location: "",
    type: "checkin"
  });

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

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['lovePassportEntries', couple?.id],
    queryFn: async () => {
      const allEntries = await base44.entities.LovePassportEntry.filter({ couple_id: couple.id });
      return allEntries.sort((a, b) => new Date(b.entry_date) - new Date(a.entry_date));
    },
    enabled: !!couple?.id
  });

  const { data: trophies = [] } = useQuery({
    queryKey: ['loveTrophies', couple?.id],
    queryFn: async () => {
      return await base44.entities.LoveTrophy.filter({ couple_id: couple.id });
    },
    enabled: !!couple?.id
  });

  const createEntryMutation = useMutation({
    mutationFn: async (entryData) => {
      return await base44.entities.LovePassportEntry.create({
        ...entryData,
        couple_id: couple.id
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['lovePassportEntries']);
      setShowDialog(false);
      setFormData({
        title: "",
        description: "",
        entry_date: new Date().toISOString().split('T')[0],
        photos: [],
        location: "",
        type: "checkin"
      });
    }
  });

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData(prev => ({
        ...prev,
        photos: [...prev.photos, file_url]
      }));
    } catch (error) {
      console.error("Error uploading photo:", error);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const removePhoto = (index) => {
    setFormData(prev => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = () => {
    createEntryMutation.mutate(formData);
  };

  const getTypeInfo = (type) => {
    return ENTRY_TYPES.find(t => t.value === type) || ENTRY_TYPES[0];
  };

  const getUniqueLocations = () => {
    const locations = entries
      .filter(e => e.location && e.coordinates)
      .map(e => ({
        location: e.location,
        coordinates: e.coordinates,
        entries: entries.filter(ent => ent.location === e.location).length
      }));
    
    // Remove duplicates
    const uniqueMap = new Map();
    locations.forEach(loc => {
      if (!uniqueMap.has(loc.location)) {
        uniqueMap.set(loc.location, loc);
      }
    });
    
    return Array.from(uniqueMap.values());
  };

  if (isLoading || !couple) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <BookOpen className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const uniqueLocations = getUniqueLocations();

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <BookOpen className="w-8 h-8 text-purple-500" />
            Love Passport
          </h1>
          <p className="text-gray-600 mt-1">
            Ваша книга отношений • {entries.length} записей • {uniqueLocations.length} мест
          </p>
        </div>
        
        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600">
              <Plus className="w-4 h-4 mr-2" />
              Добавить запись
            </Button>
          </DialogTrigger>
          
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Новая запись в паспорте</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Название</Label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Например: Поездка в Париж"
                />
              </div>

              <div className="space-y-2">
                <Label>Тип записи</Label>
                <div className="grid grid-cols-3 gap-2">
                  {ENTRY_TYPES.map((type) => (
                    <button
                      key={type.value}
                      onClick={() => setFormData({ ...formData, type: type.value })}
                      className={`p-3 rounded-lg text-center transition-all ${
                        formData.type === type.value
                          ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg"
                          : "bg-gray-100 hover:bg-gray-200"
                      }`}
                    >
                      <div className="text-2xl mb-1">{type.icon}</div>
                      <p className="text-xs font-medium">{type.label}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Дата</Label>
                <Input
                  type="date"
                  value={formData.entry_date}
                  onChange={(e) => setFormData({ ...formData, entry_date: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label>Место</Label>
                <Input
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="Где это было?"
                />
              </div>

              <div className="space-y-2">
                <Label>Описание</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Расскажите об этом моменте..."
                  rows={3}
                />
              </div>

              {/* Photos */}
              <div className="space-y-2">
                <Label>Фотографии</Label>
                <div className="grid grid-cols-3 gap-2">
                  {formData.photos.map((photo, index) => (
                    <div key={index} className="relative">
                      <img
                        src={photo}
                        alt={`Photo ${index + 1}`}
                        className="w-full aspect-square object-cover rounded-lg"
                      />
                      <button
                        onClick={() => removePhoto(index)}
                        className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full hover:bg-red-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <label className="border-2 border-dashed border-gray-300 rounded-lg aspect-square flex items-center justify-center cursor-pointer hover:border-purple-400 transition-colors">
                    <div className="text-center">
                      <Camera className="w-8 h-8 mx-auto mb-1 text-gray-400" />
                      <p className="text-xs text-gray-500">Добавить</p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                      disabled={uploadingPhoto}
                    />
                  </label>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => setShowDialog(false)}
                  variant="outline"
                  className="flex-1"
                >
                  Отмена
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={!formData.title || createEntryMutation.isPending}
                  className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                >
                  Добавить
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="entries">
        <TabsList className="grid w-full grid-cols-3 max-w-md">
          <TabsTrigger value="entries">Записи</TabsTrigger>
          <TabsTrigger value="map">Карта</TabsTrigger>
          <TabsTrigger value="trophies">Трофеи</TabsTrigger>
        </TabsList>

        {/* Entries */}
        <TabsContent value="entries" className="space-y-6">
          {entries.length > 0 ? (
            <div className="grid md:grid-cols-2 gap-6">
              <AnimatePresence>
                {entries.map((entry, index) => {
                  const typeInfo = getTypeInfo(entry.type);
                  
                  return (
                    <motion.div
                      key={entry.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <Card className="border-none shadow-xl hover:shadow-2xl transition-all overflow-hidden">
                        {entry.photos && entry.photos.length > 0 && (
                          <div className="aspect-video relative">
                            <img
                              src={entry.photos[0]}
                              alt={entry.title}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute top-3 right-3">
                              <Badge className={typeInfo.color}>
                                {typeInfo.icon} {typeInfo.label}
                              </Badge>
                            </div>
                          </div>
                        )}
                        
                        <CardContent className="p-6">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <h3 className="text-xl font-bold mb-1">{entry.title}</h3>
                              <p className="text-sm text-gray-500">
                                {format(new Date(entry.entry_date), "d MMMM yyyy", { locale: ru })}
                              </p>
                            </div>
                            {!entry.photos?.length && (
                              <div className="text-3xl">{typeInfo.icon}</div>
                            )}
                          </div>

                          {entry.description && (
                            <p className="text-gray-700 mb-3">{entry.description}</p>
                          )}

                          {entry.location && (
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <MapPin className="w-4 h-4" />
                              {entry.location}
                            </div>
                          )}

                          {entry.stamps && entry.stamps.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {entry.stamps.map((stamp, idx) => (
                                <Badge key={idx} variant="outline" className="bg-yellow-50">
                                  ✓ {stamp}
                                </Badge>
                              ))}
                            </div>
                          )}

                          {entry.photos && entry.photos.length > 1 && (
                            <div className="mt-3 grid grid-cols-3 gap-2">
                              {entry.photos.slice(1, 4).map((photo, idx) => (
                                <img
                                  key={idx}
                                  src={photo}
                                  alt={`${entry.title} ${idx + 2}`}
                                  className="w-full aspect-square object-cover rounded-lg"
                                />
                              ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          ) : (
            <Card className="border-none shadow-xl p-12 text-center">
              <BookOpen className="w-16 h-16 mx-auto mb-4 text-purple-500" />
              <h2 className="text-2xl font-bold mb-2">Начните заполнять ваш Love Passport</h2>
              <p className="text-gray-600 mb-4">
                Сохраняйте важные моменты вашей жизни вместе
              </p>
            </Card>
          )}
        </TabsContent>

        {/* Map */}
        <TabsContent value="map" className="space-y-6">
          <Card className="border-none shadow-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapIcon className="w-5 h-5 text-blue-500" />
                Карта ваших мест
              </CardTitle>
            </CardHeader>
            <CardContent>
              {uniqueLocations.length > 0 ? (
                <div className="space-y-3">
                  {uniqueLocations.map((loc, index) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-blue-50 rounded-xl">
                      <div className="flex items-center gap-3">
                        <MapPin className="w-5 h-5 text-blue-500" />
                        <div>
                          <p className="font-semibold">{loc.location}</p>
                          <p className="text-sm text-gray-600">{loc.entries} записей</p>
                        </div>
                      </div>
                      <Badge className="bg-blue-100 text-blue-700">
                        📍 Чекин
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <MapIcon className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-500">
                    Добавьте места в записи, чтобы увидеть их на карте
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Trophies */}
        <TabsContent value="trophies" className="space-y-6">
          <Card className="border-none shadow-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="w-5 h-5 text-yellow-500" />
                Love Trophies
              </CardTitle>
            </CardHeader>
            <CardContent>
              {trophies.length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {trophies.map((trophy, index) => (
                    <motion.div
                      key={trophy.id}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.05 }}
                      className="text-center p-4 rounded-xl bg-gradient-to-br from-yellow-50 to-orange-50 border-2 border-yellow-200"
                    >
                      <div className="text-5xl mb-2">{trophy.icon || "🏆"}</div>
                      <h3 className="font-semibold mb-1">{trophy.title}</h3>
                      {trophy.description && (
                        <p className="text-xs text-gray-600 mb-2">{trophy.description}</p>
                      )}
                      <Badge className="bg-yellow-400 text-yellow-900">
                        {trophy.rarity === "legendary" ? "⭐ Легендарный" :
                         trophy.rarity === "epic" ? "💎 Эпический" :
                         trophy.rarity === "rare" ? "🔷 Редкий" : "✨ Обычный"}
                      </Badge>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Award className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                  <h3 className="text-xl font-bold mb-2">Пока нет трофеев</h3>
                  <p className="text-gray-600">
                    Выполняйте квесты и достигайте вех, чтобы получить редкие трофеи
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}