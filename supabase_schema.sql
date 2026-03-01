-- Create the 88 IAU Constellations catalog table
CREATE TABLE constellations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    iau_id VARCHAR(3) UNIQUE NOT NULL, -- e.g., 'And', 'Ori'
    name VARCHAR(255) NOT NULL,
    lines JSONB NOT NULL, -- Storing the array of paths as JSONB
    star_count INTEGER NOT NULL,
    best_time VARCHAR(255),
    direction VARCHAR(255),
    latitude VARCHAR(255),
    mythology TEXT,
    navigation VARCHAR(255)
);

-- Create the User Drawings table
CREATE TABLE drawings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    constellation_id UUID REFERENCES constellations(id) ON DELETE SET NULL, -- Nullable if they draw an unknown shape
    points JSONB NOT NULL, -- The raw {x, y} coordinate array
    accuracy_score REAL, -- 0.0 to 100.0 representations
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for faster querying of a user's drawings
CREATE INDEX idx_drawings_user_id ON drawings(user_id);

-- Enable RLS on both tables
ALTER TABLE constellations ENABLE ROW LEVEL SECURITY;
ALTER TABLE drawings ENABLE ROW LEVEL SECURITY;

-- 1. CONSTELLATIONS: Everyone can read the catalog, but nobody can edit it from the client
CREATE POLICY "Public read access to constellations catalog" 
ON constellations FOR SELECT 
USING (true);

-- 2. DRAWINGS: Users can only see, insert, and update their OWN drawings
CREATE POLICY "Users can view their own drawings" 
ON drawings FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own drawings" 
ON drawings FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own drawings" 
ON drawings FOR UPDATE 
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own drawings" 
ON drawings FOR DELETE 
USING (auth.uid() = user_id);
