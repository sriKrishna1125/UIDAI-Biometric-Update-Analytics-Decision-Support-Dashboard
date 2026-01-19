import pandas as pd
import glob
import os

class DataEngine:
    def __init__(self, data_path):
        self.data_path = data_path
        self.df = None
        self.load_data()

    def load_data(self):
        print(f"Loading data from: {self.data_path}")
        all_files = glob.glob(os.path.join(self.data_path, "*.csv"))
        print(f"Files found: {len(all_files)}")
        if not all_files:
            print("WARNING: No CSV files found in the specified path.")
            self.df = pd.DataFrame()
            return

        li = []
        for filename in all_files:
            print(f"Reading: {os.path.basename(filename)}")
            df = pd.read_csv(filename, index_col=None, header=0)
            li.append(df)
        self.df = pd.concat(li, axis=0, ignore_index=True)
        print(f"Total rows loaded: {len(self.df)}")
        
        # Preprocessing
        self.df['date'] = pd.to_datetime(self.df['date'], format='%d-%m-%Y')
        self.df['year'] = self.df['date'].dt.year
        self.df['month'] = self.df['date'].dt.month
        print("Data preprocessing completed.")

    def _apply_filters(self, state=None):
        filtered_df = self.df
        if state and state != 'All':
            filtered_df = filtered_df[filtered_df['state'] == state]
        return filtered_df

    def get_summary(self, state=None):
        f_df = self._apply_filters(state)
        total_updates_5_17 = f_df['bio_age_5_17'].sum()
        total_updates_17plus = f_df['bio_age_17_'].sum()
        total_updates = total_updates_5_17 + total_updates_17plus
        
        return {
            "total_updates": int(total_updates),
            "total_5_17": int(total_updates_5_17),
            "total_17plus": int(total_updates_17plus),
            "total_states": int(f_df['state'].nunique())
        }

    def get_trends(self, state=None):
        f_df = self._apply_filters(state)
        trends = f_df.groupby(['year', 'month']).agg({
            'bio_age_5_17': 'sum',
            'bio_age_17_': 'sum'
        }).reset_index()
        trends['date'] = trends['year'].astype(str) + '-' + trends['month'].astype(str).str.zfill(2)
        return trends.to_dict(orient='records')

    def get_geography(self, state=None):
        f_df = self._apply_filters(state)
        
        # If a state is selected, group by district, otherwise by state
        group_col = 'state'
        if state and state != 'All':
            group_col = 'district'
        
        geo = f_df.groupby(group_col).agg({
            'bio_age_5_17': 'sum',
            'bio_age_17_': 'sum'
        }).reset_index()
        geo['total'] = geo['bio_age_5_17'] + geo['bio_age_17_']
        
        # Rename column to generic 'name' for frontend info if needed, or keep as is
        # The frontend expects the key to be dynamic or we can standardize it
        if group_col == 'district':
             geo = geo.rename(columns={'district': 'state'}) # Renaming temporarily to satisfy frontend expectation of 'state' key if any, but actually frontend uses dynamic key? 
             # Wait, frontend uses: labels: top10.map(d => d[group_key]), where group_key = 'state'. 
             # We should update frontend to handle dynamic keys or standardise here.
             # Let's check frontend again.
             pass

        return geo.sort_values(by='total', ascending=False).to_dict(orient='records')

    def get_raw_data(self, state=None, limit=100):
        f_df = self._apply_filters(state)
        return f_df.head(limit).to_dict(orient='records')

if __name__ == "__main__":
    engine = DataEngine(r"D:\Hackathon 3\api_data_aadhar_biometric\api_data_aadhar_biometric")
    print(engine.get_summary())
