import { supabase } from '../lib/supabase';

export async function fetchMatches(matchday) {
    const { data, error } = await supabase
        .from('matches')
        .select('*')
        .eq('matchday_id', matchday.id)
        .order('match_order');
    if (error) throw error;

    const descriptors = matchday.config?.bracket || [];
    return (data || []).map((match) => ({
        ...descriptors.find((descriptor) => descriptor.id === match.id),
        ...match,
    }));
}

export async function createMatches(matchdayId, bracket, settings) {
    const rows = bracket.map((match, index) => ({
        id: match.id,
        matchday_id: matchdayId,
        stage: match.phase,
        match_order: index + 1,
        player1_id: match.player1_id,
        player2_id: match.player2_id,
        player1_legs: 0,
        player2_legs: 0,
        status: 'SCHEDULED',
        starting_score: settings.startingScore,
        checkout_mode: settings.checkoutMode,
        best_of: settings.bestOf[match.phase],
        next_match_id: match.next_match_id,
        next_match_slot: match.next_match_slot,
        loser_next_match_id: match.loser_next_match_id,
        loser_next_match_slot: match.loser_next_match_slot,
    }));
    const { error } = await supabase.from('matches').insert(rows);
    if (error) throw error;
    return rows;
}

export async function startMatch(matchId) {
    const { data, error } = await supabase
        .from('matches')
        .update({ status: 'IN_PROGRESS' })
        .eq('id', matchId)
        .select('*')
        .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Nie udało się rozpocząć meczu.');
    return data;
}

export async function setMatchStartingPlayer(matchId, startingPlayerId) {
    const updates = { starting_player_id: startingPlayerId };
    if (startingPlayerId) updates.status = 'IN_PROGRESS';

    const { data, error } = await supabase
        .from('matches')
        .update(updates)
        .eq('id', matchId)
        .select('*')
        .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Nie udało się zapisać rozpoczynającego gracza.');
    return data;
}

export async function saveCompletedLeg(match, state, legId) {
    if (state.status !== 'FINISHED' || state.winnerIndex == null) {
        throw new Error('Leg musi być zakończony, aby zapisać jego wynik.');
    }
    const winner = state.players[state.winnerIndex];
    if (![match.player1_id, match.player2_id].includes(winner?.id)) {
        throw new Error('Zwycięzca lega nie jest uczestnikiem tego meczu.');
    }

    const player1Legs =
        (match.player1_legs || 0) + (winner.id === match.player1_id ? 1 : 0);
    const player2Legs =
        (match.player2_legs || 0) + (winner.id === match.player2_id ? 1 : 0);
    const matchWinner =
        player1Legs >= Math.ceil(match.best_of / 2)
            ? match.player1_id
            : player2Legs >= Math.ceil(match.best_of / 2)
              ? match.player2_id
              : null;
    const legNumber = (match.player1_legs || 0) + (match.player2_legs || 0) + 1;

    const { data: existingLeg, error: lookupLegError } = await supabase
        .from('legs')
        .select('id')
        .eq('id', legId)
        .maybeSingle();
    if (lookupLegError) throw lookupLegError;

    if (!existingLeg) {
        const legStartingPlayerId =
            state.players[state.startingPlayerIndex]?.id;
        if (!legStartingPlayerId) {
            throw new Error('Nie udało się ustalić rozpoczynającego lega.');
        }
        const { data: savedLeg, error: legError } = await supabase
            .from('legs')
            .insert({
                id: legId,
                match_id: match.id,
                leg_number: legNumber,
                starting_player_id: legStartingPlayerId,
                winner_id: winner.id,
                checkout_score: state.lastEvent?.checkoutPoints ?? null,
                darts_thrown_winner: winner.dartsThrown,
                dart_log: state.dartLog,
                turns_data: state.players,
            })
            .select('id')
            .maybeSingle();
        if (legError) throw legError;
        if (!savedLeg) throw new Error('Zapis lega nie został potwierdzony.');
    }

    const { data: current, error: currentError } = await supabase
        .from('matches')
        .select('player1_legs, player2_legs, winner_id, status')
        .eq('id', match.id)
        .maybeSingle();
    if (currentError) throw currentError;
    if (!current) throw new Error('Nie znaleziono meczu do aktualizacji.');

    const isFinished = Boolean(matchWinner);
    const alreadyUpdated =
        current.player1_legs === player1Legs &&
        current.player2_legs === player2Legs &&
        (isFinished
            ? current.winner_id === matchWinner && current.status === 'FINISHED'
            : current.status === 'IN_PROGRESS');

    if (!alreadyUpdated) {
        const unchanged =
            current.player1_legs === (match.player1_legs || 0) &&
            current.player2_legs === (match.player2_legs || 0);
        if (!unchanged) {
            throw new Error(
                'Wynik meczu zmienił się równolegle. Odśwież drabinkę.',
            );
        }

        const { data: updated, error: updateError } = await supabase
            .from('matches')
            .update({
                player1_legs: player1Legs,
                player2_legs: player2Legs,
                winner_id: matchWinner,
                status: isFinished ? 'FINISHED' : 'IN_PROGRESS',
            })
            .eq('id', match.id)
            .select('*')
            .maybeSingle();
        if (updateError) throw updateError;
        if (!updated)
            throw new Error('Nie udało się zaktualizować wyniku meczu.');
        return updated;
    }

    return {
        ...match,
        player1_legs: player1Legs,
        player2_legs: player2Legs,
        winner_id: matchWinner,
        status: isFinished ? 'FINISHED' : 'IN_PROGRESS',
    };
}

export async function advanceMatch(match) {
    const winnerId = match.winner_id;
    if (!winnerId || match.status !== 'FINISHED') {
        throw new Error('Awans wymaga zakończonego meczu ze zwycięzcą.');
    }
    const loserId =
        match.player1_id === winnerId ? match.player2_id : match.player1_id;
    const advances = [
        match.next_match_id && match.next_match_slot
            ? {
                  matchId: match.next_match_id,
                  slot: match.next_match_slot,
                  playerId: winnerId,
              }
            : null,
        match.loser_next_match_id && match.loser_next_match_slot
            ? {
                  matchId: match.loser_next_match_id,
                  slot: match.loser_next_match_slot,
                  playerId: loserId,
              }
            : null,
    ].filter(Boolean);

    for (const advance of advances) {
        const column = advance.slot === 1 ? 'player1_id' : 'player2_id';
        const { data, error } = await supabase
            .from('matches')
            .update({ [column]: advance.playerId })
            .eq('id', advance.matchId)
            .select('id')
            .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('Nie udało się awansować gracza.');
    }
}
