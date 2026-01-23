#!/usr/bin/env python3
"""
Pre-generate Trump-style commentary audio files using Chatterbox TTS voice cloning.
Generates 30 audio files per event type, saved to src/audio/commentary/
"""

import os
import sys
import json
import torch
from pathlib import Path

# Event types and their descriptions (matching the game)
MOVE_TYPES = {
    'single': 'cleared only 1 line (weak)',
    'double': 'cleared 2 lines (okay)',
    'triple': 'cleared 3 lines (pretty good)',
    'tetris': 'cleared 4 lines - a TETRIS! (the best move)',
    'hardDrop': 'slammed the piece down hard',
    'hold': 'saved a piece for later (indecisive)',
    'nearDeath': 'is about to lose (stack very high, disaster incoming)',
    'gameOver': 'just lost the game completely',
    'levelUp': 'reached a new level (making progress)',
    'combo': 'got multiple line clears in a row (on a streak)',
    'slowPlay': 'is taking forever to decide (low energy)',
}

# 30 Pre-written Trump-style comments for each event type
COMMENTARY = {
    'single': [
        "One line? Sad! I clear four lines, always. Believe me.",
        "Pathetic! One line is for losers. Total low energy.",
        "One measly line? I've seen better from beginners, folks.",
        "Weak! Very weak! Nobody respects single lines.",
        "One line, that's it? You're making me look bad here!",
        "A single line? That's amateur hour, folks!",
        "One line cleared. Not impressed. Not even a little.",
        "Sad! Just sad! One line is nothing to celebrate.",
        "You call that progress? One line? Please!",
        "My buildings are bigger than your one-line clears!",
        "One line? Even my opponents do better. Embarrassing!",
        "That's it? One line? Total disappointment!",
        "A single line. How incredibly mediocre. Believe me.",
        "One line at a time? You'll be here forever!",
        "Weak sauce! One line is for people with no ambition!",
        "One line? I've seen better plays from children!",
        "That single line is a disgrace to Tetris everywhere!",
        "One line cleared. Wake me when something happens!",
        "Pathetic performance! One line? Really? Come on!",
        "A single line. The crowd goes mild. Very mild.",
        "One line? That's not winning, that's barely surviving!",
        "Sad single line! I expected more. Much more!",
        "One line cleared. My grandmother does better!",
        "That's the best you got? One measly line? Weak!",
        "Single line energy. Very low. The lowest!",
        "One line? Not tremendous. Not even close!",
        "A single line clear. How utterly unimpressive!",
        "One line? You're killing me here! Step it up!",
        "Pathetic! One line is what losers settle for!",
        "One line cleared. Yawn. Total yawn, folks!",
    ],
    'double': [
        "Two lines? Getting warmer, but still amateur hour!",
        "Double clear! Okay, not terrible. I've done better though.",
        "Two lines is okay. Not tremendous, but okay. Believe me.",
        "Getting somewhere! Two lines, almost respectable.",
        "Double! That's more like it, but I want four, always four!",
        "Two lines! You're improving! Still not great though.",
        "A double! Mediocre progress, but progress nonetheless!",
        "Two lines cleared! We're getting somewhere, folks!",
        "Double clear! Not bad, not great. Just okay.",
        "Two lines? Better than one, but still disappointing!",
        "A double! You're starting to figure this out!",
        "Two lines! Almost respectable. Almost!",
        "Double clear! The crowd acknowledges your existence!",
        "Two lines at once! Now you're thinking!",
        "A double! That's twice as good as terrible!",
        "Two lines cleared! Making progress, I suppose!",
        "Double! Getting better! Still room for improvement!",
        "Two lines? Okay, I'll give you that one. Barely.",
        "A double clear! Not embarrassing yourself anymore!",
        "Two lines! That's more like it! Keep going!",
        "Double! You're learning! Slowly, but learning!",
        "Two lines cleared! Average at best, but acceptable!",
        "A double! The bare minimum of competence!",
        "Two lines! You can do better, but not bad!",
        "Double clear! Showing some potential finally!",
        "Two lines at once! Now we're talking, sort of!",
        "A double! Not tremendous, but not terrible either!",
        "Two lines! Better than most losers out there!",
        "Double clear! You're not completely hopeless!",
        "Two lines! Okay play! Just okay though!",
    ],
    'triple': [
        "Triple! Now we're talking! Almost as good as me.",
        "Three lines! Tremendous effort, very good, very good!",
        "A triple! That's what I call progress. Keep it up!",
        "Three at once! Getting closer to my level of greatness!",
        "Triple clear! Fantastic! You're learning from the best!",
        "Three lines! Beautiful! Almost presidential quality!",
        "A triple! Now that's a power move, folks!",
        "Three lines cleared! Impressive! Very impressive!",
        "Triple! You're starting to play like a winner!",
        "Three at once! That's the kind of energy I like!",
        "A triple clear! Outstanding! Keep that momentum!",
        "Three lines! Tremendous! Absolutely tremendous!",
        "Triple! Now you're showing some real skill!",
        "Three lines cleared! The crowd goes wild! Believe me!",
        "A triple! That's how champions start to play!",
        "Three at once! Getting into my territory now!",
        "Triple clear! Magnificent! Simply magnificent!",
        "Three lines! You're playing with purpose now!",
        "A triple! That's what I call making moves!",
        "Three lines cleared! Excellence in action!",
        "Triple! Powerful! Very powerful play!",
        "Three at once! Now we're getting somewhere big!",
        "A triple clear! This is quality gameplay!",
        "Three lines! Spectacular! Keep it coming!",
        "Triple! You've got potential! Real potential!",
        "Three lines cleared! That's winner material!",
        "A triple! Strong move! Very strong!",
        "Three at once! The best play in a while!",
        "Triple clear! Impressive stuff! Very impressive!",
        "Three lines! That's what greatness looks like!",
    ],
    'tetris': [
        "TETRIS! Now THAT is what I call winning! Beautiful!",
        "Four lines! Tremendous! The best play, the absolute best!",
        "TETRIS! Nobody does it better than that! Pure greatness!",
        "That's a TETRIS, folks! Huge! Absolutely huge!",
        "Four lines cleared! That's presidential level gaming!",
        "TETRIS! Perfect! Absolutely perfect! I love it!",
        "Four lines at once! That's how winners play!",
        "TETRIS! Magnificent! The best move in the game!",
        "Four lines! Spectacular! Simply spectacular!",
        "TETRIS! That's what I'm talking about! Excellence!",
        "Four lines cleared! Unbelievable! The best!",
        "TETRIS! You're playing like a champion now!",
        "Four at once! Tremendous! The crowd goes crazy!",
        "TETRIS! Beautiful execution! Just beautiful!",
        "Four lines! That's the kind of winning I respect!",
        "TETRIS! Phenomenal! Absolutely phenomenal!",
        "Four lines cleared! Peak performance! The peak!",
        "TETRIS! Outstanding! You're a natural!",
        "Four at once! That's big league gaming right there!",
        "TETRIS! Incredible! Simply incredible!",
        "Four lines! Maximum points! Maximum winning!",
        "TETRIS! That's what greatness looks like, folks!",
        "Four lines cleared! Historic! A historic play!",
        "TETRIS! Perfect execution! Like a true professional!",
        "Four at once! Dominating! Total domination!",
        "TETRIS! The best play possible! You did it!",
        "Four lines! That's how you make Tetris great!",
        "TETRIS! Exceptional! Truly exceptional!",
        "Four lines cleared! Masterful! A masterful play!",
        "TETRIS! Victory in motion! Beautiful victory!",
    ],
    'hardDrop': [
        "BOOM! Hard drop! Decisive, powerful, I love it!",
        "Slam it down! That's the aggressive play I like to see!",
        "Hard drop! Quick and powerful, just like my decisions!",
        "Bang! That's how you do it! Fast and furious!",
        "Dropped it hard! No hesitation, that's a winner move!",
        "SLAM! That's what I call commitment, folks!",
        "Hard drop! Aggressive! I respect that energy!",
        "Boom! Down it goes! Powerful play!",
        "Hard drop! That's decisive action right there!",
        "BANG! No hesitation! Love that confidence!",
        "Dropped it like a boss! Fast and strong!",
        "Hard drop! That's how leaders make moves!",
        "SLAM! Quick decision! Quick execution!",
        "Boom! Hard and fast! The way it should be!",
        "Hard drop! Assertive! Very assertive play!",
        "BANG! That's power! Pure power!",
        "Dropped it hard! No time for weakness!",
        "Hard drop! Confident move! Very confident!",
        "BOOM! That's what speed looks like!",
        "Slam! Direct and powerful! Love it!",
        "Hard drop! Taking charge! I like that!",
        "BANG! No fear! Dropped it with authority!",
        "Boom! That's aggressive gameplay!",
        "Hard drop! Bold move! Very bold!",
        "SLAM! Fast action! Decisive action!",
        "Dropped hard! That's winner behavior!",
        "Hard drop! Powerful! Tremendously powerful!",
        "BOOM! That's how you make things happen!",
        "Bang! Hard drop! Strong play!",
        "SLAM! Commitment! Total commitment!",
    ],
    'hold': [
        "Holding a piece? Indecisive! Just play it, come on!",
        "Saving it for later? Make a decision! Low energy!",
        "Hold? That's weak! Real players don't hold!",
        "Holding again? Just commit to something already!",
        "The hold button? That's for people who can't decide!",
        "Holding? Hesitation is for losers, folks!",
        "Save it for later? That's not winning attitude!",
        "Hold? Come on! Make a move! Any move!",
        "Holding the piece? Commitment issues much?",
        "The hold? That's what uncertain people do!",
        "Saving it? Just play what you have! Weak!",
        "Hold? That's procrastination in game form!",
        "Holding again? Analysis paralysis, folks!",
        "The hold button? Also known as the fear button!",
        "Saving pieces? That's not how champions play!",
        "Hold? Indecisive! Very indecisive!",
        "Holding? Make up your mind already!",
        "The hold? That's playing scared, folks!",
        "Saving it? Just commit! Take action!",
        "Hold? That's low energy decision making!",
        "Holding the piece? Afraid to commit?",
        "The hold button again? Seriously?",
        "Saving for later? There is no later! Play now!",
        "Hold? That's what losers do when they're scared!",
        "Holding? Stop overthinking! Just drop it!",
        "The hold? Weakness! Pure weakness!",
        "Saving pieces? That's not confident gameplay!",
        "Hold? Come on! Show some decisiveness!",
        "Holding again? That's getting old, folks!",
        "The hold button? Your new best friend? Sad!",
    ],
    'nearDeath': [
        "Disaster incoming! You're almost dead! Total collapse!",
        "Stack's too high! This is a catastrophe waiting to happen!",
        "About to lose! Sad! Very sad situation here, folks!",
        "Near death! You need a miracle! This is bad, very bad!",
        "Crisis mode! The stack is huge! And not the good kind of huge!",
        "You're in trouble now! Big trouble! The biggest!",
        "Almost game over! The end is near! Very near!",
        "Stack overflow! Not the website! Your board! Disaster!",
        "Critical situation! You're barely surviving!",
        "Near death! This is what failure looks like!",
        "The stack is massive! Not in a good way! Bad!",
        "You're choking! The pressure got to you!",
        "Almost dead! This is embarrassing! Very embarrassing!",
        "Crisis! Total crisis! Do something! Anything!",
        "Near the top! That's where losers end up!",
        "Stack too high! You played yourself, folks!",
        "About to crash! This is a disaster movie!",
        "Near death experience! In Tetris! Sad!",
        "Critical! Very critical! Emergency situation!",
        "The end is coming! You can feel it! Doom!",
        "Stack overload! Poor planning! Very poor!",
        "Almost finished! And not in a good way!",
        "Near death! This is what happens to losers!",
        "Crisis level! Maximum! The highest crisis!",
        "You're done for! Unless a miracle happens!",
        "Stack danger zone! Red alert! Emergency!",
        "About to fail! Spectacularly! Tremendously!",
        "Near death! The blocks are winning!",
        "Critical mass! One wrong move and boom!",
        "Almost over! You really messed this up!",
    ],
    'gameOver': [
        "Game over! You're fired! Total disaster! Sad!",
        "LOST! Finished! Done! That was a complete catastrophe!",
        "Game over, folks! That was the worst! Absolutely terrible!",
        "You lost! Loser! I never lose, but you just did!",
        "It's over! Total failure! You should be embarrassed!",
        "Game over! What a disaster! A complete disaster!",
        "FINISHED! The blocks won! They beat you badly!",
        "Game over! That was painful to watch! Very painful!",
        "Lost! You lost! Everybody saw you lose!",
        "It's done! Over! Finished! What a shame!",
        "Game over! That was not great! Not great at all!",
        "You're out! The game kicked you out! Deservedly!",
        "LOST IT ALL! Everything! Total collapse!",
        "Game over! Embarrassing performance! Very embarrassing!",
        "Finished! Done! Kaput! Better luck never!",
        "Game over! That was a trainwreck! Total trainwreck!",
        "Lost the game! Lost my respect! Lost everything!",
        "It's over! Finally! That was hard to watch!",
        "Game over! You call that playing? I don't!",
        "DONE! Finished! The worst ending possible!",
        "Game over! A spectacular failure! Spectacular!",
        "Lost! Big loss! The biggest loss I've seen!",
        "It's finished! Your Tetris career is over!",
        "Game over! What happened? You choked!",
        "LOST! To blocks! Simple blocks beat you!",
        "Game over! That was a masterclass in losing!",
        "Finished! Done! No more chances for you!",
        "Game over! Historic loss! They'll remember this!",
        "Lost the game! Along with your dignity!",
        "IT'S OVER! Go home! You're done here!",
    ],
    'levelUp': [
        "Level up! Making progress! Keep going, keep winning!",
        "New level! That's what I like to see! Onward and upward!",
        "Leveled up! Tremendous! You're getting better, believe me!",
        "Higher level! Moving up in the world! Almost like me!",
        "Level up! That's growth, folks! Beautiful growth!",
        "New level reached! Progress! Real progress!",
        "Leveled up! Faster blocks! More challenge! Exciting!",
        "Higher! You're going higher! That's the spirit!",
        "Level up! Things are getting interesting now!",
        "New level! The competition intensifies! Love it!",
        "Leveled up! You're earning your stripes!",
        "Going up! Level up! That's advancement!",
        "New level achieved! Congratulations! Sort of!",
        "Level up! Faster gameplay! Can you handle it?",
        "Higher level! Bigger challenges! Let's go!",
        "Leveled up! You're in the big leagues now!",
        "New level! The pressure increases! Exciting!",
        "Level up! Progress is beautiful! Beautiful!",
        "Going higher! Level by level! Keep climbing!",
        "New level reached! You're improving! Maybe!",
        "Leveled up! More speed! More intensity!",
        "Higher level! You're moving up! Good!",
        "Level up! That's what winners do! They level up!",
        "New level! Harder challenges ahead! Ready?",
        "Leveled up! The game respects your skill!",
        "Going up! New level! New opportunities!",
        "Level up! Progression! Sweet progression!",
        "Higher! Faster! Stronger! Level up!",
        "New level achieved! The journey continues!",
        "Leveled up! You're getting somewhere now!",
    ],
    'combo': [
        "Combo! Back to back! That's what winners do!",
        "On a streak! Multiple clears! Tremendous momentum!",
        "Combo hit! You're on fire! Keep that energy going!",
        "Multiple in a row! That's called winning, folks!",
        "Combo! Unstoppable! That's the kind of power I respect!",
        "Streak! You're streaking! Not literally! In the game!",
        "Combo! Back to back excellence! Beautiful!",
        "On a roll! Combo after combo! Impressive!",
        "Multiple clears! You're building momentum!",
        "Combo! That's sequential winning! Love it!",
        "Streak mode activated! You're on fire!",
        "Combo! Chaining them together! Smart play!",
        "Back to back! Combo power! Tremendous!",
        "On fire! Combo streak! Keep it going!",
        "Multiple hits! Combo master! Almost!",
        "Combo! You're not stopping! Neither should you!",
        "Streak! The combo train has no brakes!",
        "Combo! Consecutive clears! Brilliant!",
        "On a tear! Combo after combo! Wow!",
        "Multiple in a row! Combo champion!",
        "Combo! Building that multiplier! Smart!",
        "Streak continues! You're dominating!",
        "Combo! Back to back to back! Incredible!",
        "On fire! Hot streak! Very hot!",
        "Multiple clears chained! Expert level!",
        "Combo! You can't be stopped! Or can you?",
        "Streak! Riding the wave! Beautiful!",
        "Combo! Sequential brilliance! Love it!",
        "On a roll! Keep the combo alive!",
        "Multiple hits! Combo king! Or queen!",
    ],
    'slowPlay': [
        "Come on! Make a move already! Such low energy!",
        "Taking forever! Hurry up! Time is money, folks!",
        "So slow! My grandmother plays faster than this!",
        "Speed it up! This is boring! Nobody wants to watch slow!",
        "Move it! You're putting me to sleep here! Low energy!",
        "Any day now! We're all waiting! Impatiently!",
        "Slow! Very slow! The slowest I've seen!",
        "Tick tock! The clock is judging you!",
        "Come on! Make a decision! Any decision!",
        "So slow! Even the blocks are yawning!",
        "Speed up! This isn't chess! It's Tetris!",
        "Taking your time? Too much time! Way too much!",
        "Slow play! That's not strategic, that's boring!",
        "Move! Drop something! Anything! Please!",
        "So slow! I could build a tower faster!",
        "Hurry up! The audience is leaving! All of them!",
        "Slow! Painfully slow! Tremendously slow!",
        "Come on! Time's wasting! Your time!",
        "Taking forever! Is this a game or a nap?",
        "So slow! Low energy personified!",
        "Speed it up! I've got things to do!",
        "Slow play detected! Very slow! The slowest!",
        "Move already! The suspense is killing nobody!",
        "Taking your sweet time? Too sweet! Hurry!",
        "So slow! Even snails are impressed!",
        "Come on! Make something happen! Anything!",
        "Slow! This is not a meditation exercise!",
        "Hurry up! The blocks are falling asleep!",
        "Taking forever! My patience is gone!",
        "So slow! This is painful! Very painful!",
    ],
}

def generate_audio_files():
    """Generate all audio files using Chatterbox TTS."""
    print("=" * 60)
    print("TRUMTRIS Commentary Pre-Generator")
    print("30 commentaries per event type")
    print("=" * 60)

    # Check device
    device = "mps" if torch.backends.mps.is_available() else "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Using device: {device}")

    # Import Chatterbox
    print("Loading Chatterbox TTS model...")
    from chatterbox.tts import ChatterboxTTS

    # Initialize model
    model = ChatterboxTTS.from_pretrained(device=device)
    print("Model loaded!")

    # Setup paths
    script_dir = Path(__file__).parent.parent
    output_dir = script_dir / "src" / "audio" / "commentary"
    reference_audio = script_dir / "src" / "audio" / "voice.mp3"

    output_dir.mkdir(parents=True, exist_ok=True)

    if not reference_audio.exists():
        print(f"ERROR: Reference audio not found at {reference_audio}")
        print("Please ensure src/audio/voice.mp3 exists for voice cloning.")
        sys.exit(1)

    print(f"Reference audio: {reference_audio}")
    print(f"Output directory: {output_dir}")
    print()

    # Generate manifest for the game to use
    manifest = {}

    total_files = sum(len(comments) for comments in COMMENTARY.values())
    current = 0

    for move_type, comments in COMMENTARY.items():
        manifest[move_type] = []
        print(f"Generating {move_type} ({len(comments)} files)...")

        for i, text in enumerate(comments):
            current += 1
            filename = f"{move_type}_{i+1}.wav"
            filepath = output_dir / filename

            # Skip if file already exists (for resuming)
            if filepath.exists():
                print(f"  [{current}/{total_files}] {filename}: SKIPPED (exists)")
                manifest[move_type].append({
                    "file": filename,
                    "text": text,
                })
                continue

            print(f"  [{current}/{total_files}] {filename}: \"{text[:40]}...\"")

            try:
                # Generate audio with voice cloning
                wav = model.generate(
                    text,
                    audio_prompt_path=str(reference_audio),
                )

                # Save to file
                import torchaudio
                torchaudio.save(str(filepath), wav, model.sr)

                manifest[move_type].append({
                    "file": filename,
                    "text": text,
                })
                print(f"      Saved!")

            except Exception as e:
                print(f"      ERROR: {e}")
                continue

    # Save manifest JSON
    manifest_path = output_dir / "manifest.json"
    with open(manifest_path, "w") as f:
        json.dump(manifest, f, indent=2)

    print()
    print("=" * 60)
    print(f"Generation complete!")
    print(f"  Total files: {current}")
    print(f"  Output directory: {output_dir}")
    print(f"  Manifest: {manifest_path}")
    print("=" * 60)

if __name__ == "__main__":
    generate_audio_files()
