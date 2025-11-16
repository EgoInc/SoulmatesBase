import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Camera, Heart, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

const INTERESTS = [
  "Путешествия", "Кино", "Музыка", "Спорт", "Кулинария", "Искусство",
  "Фотография", "Танцы", "Книги", "Настольные игры", "Йога", "Природа"
];

export default function CreateCoupleOnboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [user, setUser] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [user1Data, setUser1Data] = useState({
    display_name: "",
    age: "",
    gender: "",
    photos: []
  });

  const [user2Data, setUser2Data] = useState({
    display_name: "",
    age: "",
    gender: "",
    email: ""
  });

  const [coupleData, setCoupleData] = useState({
    couple_name: "",
    couple_bio: "",
    relationship_start: "",
    how_we_met: "",
    couple_photo: "",
    interests: []
  });

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  const handlePhotoUpload = async (e, target) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      
      if (target === "user1") {
        setUser1Data(prev => ({ ...prev, photos: [file_url] }));
      } else {
        setCoupleData(prev => ({ ...prev, couple_photo: file_url }));
      }
    } catch (error) {
      console.error("Error uploading photo:", error);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const toggleInterest = (interest) => {
    setCoupleData(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest]
    }));
  };

  const handleCreateCouple = async () => {
    try {
      // Создаем профиль для первого пользователя (текущий user)
      const profile1 = await base44.entities.UserProfile.create({
        user_id: user.id,
        display_name: user1Data.display_name,
        age: parseInt(user1Data.age),
        gender: user1Data.gender,
        photos: user1Data.photos,
        status: "in_couple"
      });

      // Создаем пару со статусом pending (ждем подтверждения партнера)
      const couple = await base44.entities.Couple.create({
        user1_id: user.id,
        user2_id: user2Data.email, // Временно используем email как идентификатор
        couple_name: coupleData.couple_name,
        couple_bio: coupleData.couple_bio,
        relationship_start: coupleData.relationship_start,
        how_we_met: coupleData.how_we_met,
        couple_photo: coupleData.couple_photo,
        interests: coupleData.interests,
        status: "pending",
        confirmed_by_user1: true,
        confirmed_by_user2: false
      });

      // Обновляем профиль с couple_id
      await base44.entities.UserProfile.update(profile1.id, {
        couple_id: couple.id
      });

      // Отправляем email-приглашение партнеру
      await base44.integrations.Core.SendEmail({
        to: user2Data.email,
        subject: `${user1Data.display_name} приглашает вас создать пару в Together!`,
        body: `Привет, ${user2Data.display_name}!\n\n${user1Data.display_name} хочет создать пару с вами в приложении Together.\n\nЗарегистрируйтесь по ссылке: ${window.location.origin}\n\nДо встречи! ❤️`
      });

      navigate(createPageUrl("CoupleProfile"));
    } catch (error) {
      console.error("Error creating couple:", error);
    }
  };

  return (
    <div className="min-h-screen p-4 py-8">
      <div className="max-w-2xl mx-auto">
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">Шаг {step} из 3</span>
            <span className="text-sm text-gray-500">{Math.round((step / 3) * 100)}%</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-pink-500 to-purple-500 transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        {/* Step 1: Your Info */}
        {step === 1 && (
          <Card className="border-none shadow-xl">
            <CardHeader>
              <CardTitle className="text-2xl flex items-center gap-2">
                <Heart className="w-6 h-6 text-pink-500" />
                О вас
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex justify-center">
                <label className="cursor-pointer">
                  {user1Data.photos.length > 0 ? (
                    <img
                      src={user1Data.photos[0]}
                      alt="Your photo"
                      className="w-32 h-32 rounded-full object-cover border-4 border-pink-200"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center border-4 border-pink-200">
                      <Camera className="w-12 h-12 text-pink-500" />
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, "user1")}
                    className="hidden"
                    disabled={uploadingPhoto}
                  />
                </label>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Ваше имя</Label>
                  <Input
                    value={user1Data.display_name}
                    onChange={(e) => setUser1Data({ ...user1Data, display_name: e.target.value })}
                    placeholder="Имя"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Возраст</Label>
                    <Input
                      type="number"
                      value={user1Data.age}
                      onChange={(e) => setUser1Data({ ...user1Data, age: e.target.value })}
                      placeholder="Возраст"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Пол</Label>
                    <select
                      value={user1Data.gender}
                      onChange={(e) => setUser1Data({ ...user1Data, gender: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg"
                    >
                      <option value="">Выберите</option>
                      <option value="male">Мужской</option>
                      <option value="female">Женский</option>
                      <option value="other">Другой</option>
                    </select>
                  </div>
                </div>
              </div>

              <Button
                onClick={() => setStep(2)}
                disabled={!user1Data.display_name || !user1Data.age || !user1Data.gender}
                className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
              >
                Далее <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Partner Info */}
        {step === 2 && (
          <Card className="border-none shadow-xl">
            <CardHeader>
              <CardTitle className="text-2xl flex items-center gap-2">
                <Heart className="w-6 h-6 text-purple-500" />
                О вашем партнере
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Имя партнера</Label>
                  <Input
                    value={user2Data.display_name}
                    onChange={(e) => setUser2Data({ ...user2Data, display_name: e.target.value })}
                    placeholder="Имя"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Email партнера</Label>
                  <Input
                    type="email"
                    value={user2Data.email}
                    onChange={(e) => setUser2Data({ ...user2Data, email: e.target.value })}
                    placeholder="email@example.com"
                  />
                  <p className="text-sm text-gray-500">
                    Мы отправим приглашение на этот email
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Возраст</Label>
                    <Input
                      type="number"
                      value={user2Data.age}
                      onChange={(e) => setUser2Data({ ...user2Data, age: e.target.value })}
                      placeholder="Возраст"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Пол</Label>
                    <select
                      value={user2Data.gender}
                      onChange={(e) => setUser2Data({ ...user2Data, gender: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg"
                    >
                      <option value="">Выберите</option>
                      <option value="male">Мужской</option>
                      <option value="female">Женский</option>
                      <option value="other">Другой</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => setStep(1)}
                  variant="outline"
                  className="flex-1"
                >
                  Назад
                </Button>
                <Button
                  onClick={() => setStep(3)}
                  disabled={!user2Data.display_name || !user2Data.email || !user2Data.age || !user2Data.gender}
                  className="flex-1 bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                >
                  Далее <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Couple Info */}
        {step === 3 && (
          <Card className="border-none shadow-xl">
            <CardHeader>
              <CardTitle className="text-2xl flex items-center gap-2">
                <Heart className="w-6 h-6 text-pink-500 fill-pink-500" />
                О вашей паре
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex justify-center">
                <label className="cursor-pointer">
                  {coupleData.couple_photo ? (
                    <img
                      src={coupleData.couple_photo}
                      alt="Couple photo"
                      className="w-32 h-32 rounded-full object-cover border-4 border-pink-200"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center border-4 border-pink-200">
                      <Camera className="w-12 h-12 text-pink-500" />
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, "couple")}
                    className="hidden"
                    disabled={uploadingPhoto}
                  />
                </label>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Название пары</Label>
                  <Input
                    value={coupleData.couple_name}
                    onChange={(e) => setCoupleData({ ...coupleData, couple_name: e.target.value })}
                    placeholder="Например: Маша и Саша"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Дата начала отношений</Label>
                  <Input
                    type="date"
                    value={coupleData.relationship_start}
                    onChange={(e) => setCoupleData({ ...coupleData, relationship_start: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Как вы познакомились</Label>
                  <Textarea
                    value={coupleData.how_we_met}
                    onChange={(e) => setCoupleData({ ...coupleData, how_we_met: e.target.value })}
                    placeholder="Расскажите вашу историю..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label>О паре</Label>
                  <Textarea
                    value={coupleData.couple_bio}
                    onChange={(e) => setCoupleData({ ...coupleData, couple_bio: e.target.value })}
                    placeholder="Опишите вашу пару..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Общие интересы</Label>
                  <div className="flex flex-wrap gap-2">
                    {INTERESTS.map((interest) => (
                      <Badge
                        key={interest}
                        variant={coupleData.interests.includes(interest) ? "default" : "outline"}
                        className={`cursor-pointer transition-all ${
                          coupleData.interests.includes(interest)
                            ? "bg-gradient-to-r from-pink-500 to-purple-500 text-white"
                            : "hover:bg-pink-50"
                        }`}
                        onClick={() => toggleInterest(interest)}
                      >
                        {interest}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => setStep(2)}
                  variant="outline"
                  className="flex-1"
                >
                  Назад
                </Button>
                <Button
                  onClick={handleCreateCouple}
                  disabled={!coupleData.couple_name || !coupleData.relationship_start}
                  className="flex-1 bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                >
                  <Heart className="w-4 h-4 mr-2 fill-white" />
                  Создать пару
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}