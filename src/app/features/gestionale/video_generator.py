import os
import json
from datetime import datetime
from typing import List, Dict
from moviepy.editor import (
    VideoClip, ImageClip, TextClip, CompositeVideoClip,
    AudioFileClip, concatenate_videoclips
)
from moviepy.video.fx import fadein, fadeout
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import numpy as np

class ReelGenerator:
    """
    Generatore automatico di Reels per vendita auto
    """
    
    def __init__(self, config_path: str = "config.json"):
        """Inizializza il generatore con configurazione"""
        with open(config_path, 'r', encoding='utf-8') as f:
            self.config = json.load(f)
        
        self.width = 1080
        self.height = 1920
        self.fps = 30
        self.duration_per_image = 2.5  # secondi per immagine
        
    def generate_reel(self, auto_data: Dict, output_path: str = None) -> str:
        """
        Genera un reel completo per un'auto
        
        Args:
            auto_data: Dizionario con dati auto
            output_path: Path di output (opzionale)
            
        Returns:
            Path del video generato
        """
        try:
            # 1. Prepara le immagini
            image_clips = self._create_image_clips(auto_data['immagini'])
            
            # 2. Crea gli overlay di testo
            text_clips = self._create_text_overlays(auto_data)
            
            # 3. Crea i badge animati
            badge_clips = self._create_badges(auto_data)
            
            # 4. Crea il prezzo e CTA
            cta_clip = self._create_cta(auto_data)
            
            # 5. Aggiungi logo aziendale
            logo_clip = self._create_logo_overlay()
            
            # 6. Componi tutti gli elementi
            video_clips = []
            total_duration = 0
            
            for i, img_clip in enumerate(image_clips):
                # Calcola timing per questa sezione
                start = total_duration
                duration = img_clip.duration
                
                # Sovrapponi elementi per questa sezione
                section_clips = [img_clip]
                
                # Aggiungi testi con timing
                for text_clip in text_clips:
                    section_clips.append(
                        text_clip.set_start(start).set_duration(duration)
                    )
                
                # Badge animato solo sulla prima immagine
                if i == 0:
                    for badge in badge_clips:
                        section_clips.append(
                            badge.set_start(start).set_duration(duration)
                        )
                
                # CTA appare nell'ultima immagine
                if i == len(image_clips) - 1:
                    section_clips.append(
                        cta_clip.set_start(start).set_duration(duration)
                    )
                
                # Logo sempre presente
                section_clips.append(
                    logo_clip.set_start(start).set_duration(duration)
                )
                
                video_clips.extend(section_clips)
                total_duration += duration
            
            # 7. Componi il video finale
            final_video = CompositeVideoClip(
                video_clips,
                size=(self.width, self.height)
            )
            
            # 8. Aggiungi audio
            if 'musica' in auto_data and auto_data['musica']:
                audio = AudioFileClip(auto_data['musica'])
                audio = audio.subclip(0, min(audio.duration, final_video.duration))
                audio = audio.volumex(0.3)  # Volume al 30%
                final_video = final_video.set_audio(audio)
            
            # 9. Esporta il video
            if output_path is None:
                timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                marca = auto_data['marca'].replace(' ', '_')
                modello = auto_data['modello'].replace(' ', '_')
                output_path = f"output/{marca}_{modello}_{timestamp}.mp4"
            
            os.makedirs(os.path.dirname(output_path), exist_ok=True)
            
            final_video.write_videofile(
                output_path,
                fps=self.fps,
                codec='libx264',
                audio_codec='aac',
                preset='medium',
                bitrate='8000k'
            )
            
            return output_path
            
        except Exception as e:
            raise Exception(f"Errore nella generazione del reel: {str(e)}")
    
    def _create_image_clips(self, image_paths: List[str]) -> List[VideoClip]:
        """Crea clip video dalle immagini con effetti"""
        clips = []
        
        for i, img_path in enumerate(image_paths):
            # Carica e processa l'immagine
            img = Image.open(img_path)
            img = self._process_image(img)
            
            # Crea clip con zoom animato
            clip = ImageClip(np.array(img))
            clip = clip.set_duration(self.duration_per_image)
            
            # Effetto zoom progressivo
            def zoom_effect(t):
                zoom = 1 + (t / self.duration_per_image) * 0.1
                return zoom
            
            clip = clip.resize(lambda t: zoom_effect(t))
            
            # Fade in/out
            if i == 0:
                clip = clip.fx(fadein, 0.3)
            if i == len(image_paths) - 1:
                clip = clip.fx(fadeout, 0.3)
            
            clips.append(clip)
        
        return clips
    
    def _process_image(self, img: Image.Image) -> Image.Image:
        """Processa l'immagine: ritaglio, miglioramento, gradient overlay"""
        # Ridimensiona mantenendo aspect ratio
        img_width, img_height = img.size
        target_ratio = self.height / self.width
        img_ratio = img_height / img_width
        
        if img_ratio > target_ratio:
            # Immagine troppo alta, ritaglia verticalmente
            new_height = int(img_width * target_ratio)
            top = (img_height - new_height) // 2
            img = img.crop((0, top, img_width, top + new_height))
        else:
            # Immagine troppo larga, ritaglia orizzontalmente
            new_width = int(img_height / target_ratio)
            left = (img_width - new_width) // 2
            img = img.crop((left, 0, left + new_width, img_height))
        
        # Ridimensiona alla risoluzione finale
        img = img.resize((self.width, self.height), Image.Resampling.LANCZOS)
        
        # Migliora contrasto e saturazione
        enhancer = ImageEnhance.Contrast(img)
        img = enhancer.enhance(1.1)
        enhancer = ImageEnhance.Color(img)
        img = enhancer.enhance(1.15)
        
        # Aggiungi gradient overlay dal basso
        overlay = Image.new('RGBA', (self.width, self.height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(overlay)
        
        for y in range(self.height // 2, self.height):
            alpha = int(((y - self.height // 2) / (self.height // 2)) * 200)
            draw.rectangle([(0, y), (self.width, y + 1)], fill=(0, 0, 0, alpha))
        
        img = img.convert('RGBA')
        img = Image.alpha_composite(img, overlay)
        img = img.convert('RGB')
        
        return img
    
    def _create_text_overlays(self, auto_data: Dict) -> List[VideoClip]:
        """Crea tutti gli overlay di testo"""
        clips = []
        colors = self.config['template']['colors']
        
        # Marca (piccola, in alto)
        marca_clip = TextClip(
            auto_data['marca'].upper(),
            fontsize=35,
            color=colors['text_secondary'],
            font=self.config['branding']['font_primary'],
            method='caption',
            size=(self.width - 100, None)
        )
        marca_clip = marca_clip.set_position(('center', 1200))
        clips.append(marca_clip)
        
        # Modello (grande, centrale)
        modello_clip = TextClip(
            auto_data['modello'].upper(),
            fontsize=70,
            color=colors['text_primary'],
            font=self.config['branding']['font_primary'],
            method='caption',
            size=(self.width - 100, None),
            stroke_color='black',
            stroke_width=2
        )
        modello_clip = modello_clip.set_position(('center', 1260))
        clips.append(modello_clip)
        
        # Anno e KM (box con glassmorphism)
        info_text = f"Anno {auto_data['anno']}  •  {auto_data['km']} km"
        info_clip = self._create_info_box(info_text, y_position=1380)
        clips.append(info_clip)
        
        # Punti di forza (badge)
        y_offset = 1480
        for punto in auto_data['punti_forza'][:3]:  # Max 3 punti
            badge = self._create_badge_text(punto, y_offset)
            clips.append(badge)
            y_offset += 50
        
        return clips
    
    def _create_info_box(self, text: str, y_position: int) -> VideoClip:
        """Crea un box informativo con sfondo semi-trasparente"""
        # Crea immagine per il box
        box_width = 600
        box_height = 80
        box_img = Image.new('RGBA', (box_width, box_height), (255, 255, 255, 40))
        
        # Aggiungi blur per effetto glassmorphism
        box_img = box_img.filter(ImageFilter.GaussianBlur(5))
        
        # Aggiungi bordo
        draw = ImageDraw.Draw(box_img)
        draw.rectangle(
            [(0, 0), (box_width - 1, box_height - 1)],
            outline=(255, 255, 255, 80),
            width=2
        )
        
        # Converti in clip
        box_clip = ImageClip(np.array(box_img))
        box_clip = box_clip.set_position(((self.width - box_width) // 2, y_position))
        
        # Aggiungi testo sopra
        text_clip = TextClip(
            text,
            fontsize=28,
            color='white',
            font=self.config['branding']['font_secondary']
        )
        text_clip = text_clip.set_position(('center', y_position + 25))
        
        # Combina box e testo
        return CompositeVideoClip([box_clip, text_clip], size=(self.width, self.height))
    
    def _create_badge_text(self, text: str, y_position: int) -> VideoClip:
        """Crea un badge per i punti di forza"""
        # Crea immagine badge
        badge_width = 400
        badge_height = 40
        badge_img = Image.new('RGBA', (badge_width, badge_height), (255, 255, 255, 60))
        
        # Arrotonda gli angoli
        mask = Image.new('L', (badge_width, badge_height), 0)
        draw = ImageDraw.Draw(mask)
        draw.rounded_rectangle([(0, 0), (badge_width, badge_height)], radius=20, fill=255)
        badge_img.putalpha(mask)
        
        badge_clip = ImageClip(np.array(badge_img))
        badge_clip = badge_clip.set_position(((self.width - badge_width) // 2, y_position))
        
        # Testo
        text_clip = TextClip(
            f"✓ {text}",
            fontsize=22,
            color='white',
            font=self.config['branding']['font_secondary']
        )
        text_clip = text_clip.set_position(('center', y_position + 8))
        
        return CompositeVideoClip([badge_clip, text_clip], size=(self.width, self.height))
    
    def _create_badges(self, auto_data: Dict) -> List[VideoClip]:
        """Crea badge animati (es. DISPONIBILE ORA)"""
        clips = []
        colors = self.config['template']['colors']
        
        # Badge "DISPONIBILE ORA" con animazione pulsante
        badge_width = 280
        badge_height = 50
        
        def make_badge_frame(t):
            # Animazione pulsante
            scale = 1 + 0.05 * np.sin(t * 4)
            
            badge_img = Image.new('RGBA', (badge_width, badge_height), colors['accent'])
            draw = ImageDraw.Draw(badge_img)
            
            # Arrotonda
            mask = Image.new('L', (badge_width, badge_height), 0)
            draw_mask = ImageDraw.Draw(mask)
            draw_mask.rounded_rectangle([(0, 0), (badge_width, badge_height)], radius=25, fill=255)
            badge_img.putalpha(mask)
            
            # Scala per animazione
            new_size = (int(badge_width * scale), int(badge_height * scale))
            badge_img = badge_img.resize(new_size, Image.Resampling.LANCZOS)
            
            # Centra su canvas trasparente
            canvas = Image.new('RGBA', (badge_width + 20, badge_height + 20), (0, 0, 0, 0))
            offset = ((canvas.width - badge_img.width) // 2, (canvas.height - badge_img.height) // 2)
            canvas.paste(badge_img, offset, badge_img)
            
            return np.array(canvas)
        
        badge_clip = VideoClip(make_badge_frame, duration=10)
        badge_clip = badge_clip.set_position((self.width - badge_width - 60, 100))
        
        # Testo sul badge
        badge_text = TextClip(
            "⚡ DISPONIBILE ORA",
            fontsize=20,
            color='black',
            font=self.config['branding']['font_primary']
        )
        badge_text = badge_text.set_position((self.width - badge_width - 30, 113))
        
        clips.extend([badge_clip, badge_text])
        return clips
    
    def _create_cta(self, auto_data: Dict) -> VideoClip:
        """Crea il box CTA con prezzo e link WhatsApp"""
        colors = self.config['template']['colors']
        
        # Box grande per il prezzo
        cta_width = 700
        cta_height = 140
        
        cta_img = Image.new('RGBA', (cta_width, cta_height), colors['accent'])
        draw = ImageDraw.Draw(cta_img)
        
        # Arrotonda
        mask = Image.new('L', (cta_width, cta_height), 0)
        draw_mask = ImageDraw.Draw(mask)
        draw_mask.rounded_rectangle([(0, 0), (cta_width, cta_height)], radius=30, fill=255)
        cta_img.putalpha(mask)
        
        cta_clip = ImageClip(np.array(cta_img))
        cta_clip = cta_clip.set_position(((self.width - cta_width) // 2, 1650))
        
        # Testo "Prezzo speciale"
        label_clip = TextClip(
            "Prezzo speciale",
            fontsize=24,
            color='rgba(0,0,0,0.7)',
            font=self.config['branding']['font_secondary']
        )
        label_clip = label_clip.set_position((240, 1670))
        
        # Prezzo grande
        prezzo_clip = TextClip(
            f"€{auto_data['prezzo']}",
            fontsize=55,
            color='black',
            font=self.config['branding']['font_primary']
        )
        prezzo_clip = prezzo_clip.set_position((220, 1700))
        
        # Freccia/icona WhatsApp
        arrow_clip = TextClip(
            "→",
            fontsize=50,
            color='black',
            font=self.config['branding']['font_primary']
        )
        arrow_clip = arrow_clip.set_position((780, 1710))
        
        return CompositeVideoClip(
            [cta_clip, label_clip, prezzo_clip, arrow_clip],
            size=(self.width, self.height)
        )
    
    def _create_logo_overlay(self) -> VideoClip:
        """Crea overlay con logo aziendale"""
        logo_path = self.config['branding']['logo_path']
        
        if os.path.exists(logo_path):
            logo = Image.open(logo_path)
            # Ridimensiona logo
            logo.thumbnail((200, 80), Image.Resampling.LANCZOS)
            logo_clip = ImageClip(np.array(logo))
            logo_clip = logo_clip.set_position(('center', 1840))
        else:
            # Fallback: testo azienda
            logo_clip = TextClip(
                self.config['branding']['company_name'].upper(),
                fontsize=22,
                color='rgba(255,255,255,0.7)',
                font=self.config['branding']['font_primary']
            )
            logo_clip = logo_clip.set_position(('center', 1850))
        
        return logo_clip


# BATCH PROCESSOR
class BatchReelGenerator:
    """Genera reels in batch con gestione errori e logging"""
    
    def __init__(self, config_path: str = "config.json"):
        self.generator = ReelGenerator(config_path)
        self.results = []
    
    def generate_batch(self, auto_list: List[Dict]) -> List[Dict]:
        """
        Genera reels per lista di auto
        
        Args:
            auto_list: Lista di dizionari con dati auto
            
        Returns:
            Lista con risultati (success/error per ogni auto)
        """
        self.results = []
        
        for i, auto_data in enumerate(auto_list, 1):
            print(f"[{i}/{len(auto_list)}] Generazione reel per {auto_data['marca']} {auto_data['modello']}...")
            
            try:
                output_path = self.generator.generate_reel(auto_data)
                self.results.append({
                    'auto_id': auto_data.get('id'),
                    'status': 'success',
                    'output_path': output_path,
                    'error': None
                })
                print(f"✓ Completato: {output_path}")
                
            except Exception as e:
                self.results.append({
                    'auto_id': auto_data.get('id'),
                    'status': 'error',
                    'output_path': None,
                    'error': str(e)
                })
                print(f"✗ Errore: {str(e)}")
        
        return self.results
    
    def save_results_log(self, log_path: str = "batch_results.json"):
        """Salva risultati in file JSON"""
        with open(log_path, 'w', encoding='utf-8') as f:
            json.dump({
                'timestamp': datetime.now().isoformat(),
                'total': len(self.results),
                'success': sum(1 for r in self.results if r['status'] == 'success'),
                'errors': sum(1 for r in self.results if r['status'] == 'error'),
                'results': self.results
            }, f, indent=2, ensure_ascii=False)