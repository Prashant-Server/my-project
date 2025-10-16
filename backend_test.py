import requests
import sys
import json
import base64
from datetime import datetime

class WorkStatusAPITester:
    def __init__(self, base_url="https://work-status-dash-1.preview.emergentagent.com"):
        self.base_url = base_url
        self.admin_token = None
        self.test_client_id = None
        self.test_job_id = None
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json()
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    print(f"   Response: {response.json()}")
                except:
                    print(f"   Response: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_admin_login(self):
        """Test admin login and get token"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "admin/login",
            200,
            data={"username": "admin", "password": "admin123"}
        )
        if success and 'token' in response:
            self.admin_token = response['token']
            print(f"   Token obtained: {self.admin_token[:20]}...")
            return True
        return False

    def test_get_clients(self):
        """Test getting all clients"""
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        success, response = self.run_test(
            "Get All Clients",
            "GET",
            "admin/clients",
            200,
            headers=headers
        )
        if success and isinstance(response, list):
            print(f"   Found {len(response)} clients")
            # Find test client
            for client in response:
                if client.get('phone') == '8126355455':
                    self.test_client_id = client['id']
                    print(f"   Test client found: {client['name']} (ID: {self.test_client_id})")
                    break
        return success

    def test_create_job_without_images(self):
        """Test creating a job without images"""
        if not self.test_client_id:
            print("❌ Cannot test job creation - no test client found")
            return False
            
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        job_data = {
            "client_id": self.test_client_id,
            "description": "Test job without images - API test"
        }
        
        success, response = self.run_test(
            "Create Job Without Images",
            "POST",
            "admin/jobs",
            200,
            data=job_data,
            headers=headers
        )
        
        if success and 'id' in response:
            self.test_job_id = response['id']
            print(f"   Job created with ID: {self.test_job_id}")
            print(f"   Job description: {response.get('description')}")
            print(f"   Job status: {response.get('status')}")
            print(f"   Images count: {len(response.get('images', []))}")
        return success

    def test_update_job_with_images(self):
        """Test updating a job with images"""
        if not self.test_job_id:
            print("❌ Cannot test job update - no test job found")
            return False
            
        # Create a simple base64 test image (1x1 pixel red PNG)
        test_image_b64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=="
        
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        update_data = {
            "status": "In Progress",
            "images": [test_image_b64, test_image_b64]  # Add 2 test images
        }
        
        success, response = self.run_test(
            "Update Job With Images",
            "PUT",
            f"admin/jobs/{self.test_job_id}",
            200,
            data=update_data,
            headers=headers
        )
        
        if success:
            print(f"   Updated job status: {response.get('status')}")
            print(f"   Images count: {len(response.get('images', []))}")
            if response.get('images'):
                print(f"   First image preview: {response['images'][0][:50]}...")
        return success

    def test_create_job_with_images_flow(self):
        """Test the complete flow of creating job with images (as done in frontend)"""
        if not self.test_client_id:
            print("❌ Cannot test job creation flow - no test client found")
            return False
            
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        
        # Step 1: Create job without images
        job_data = {
            "client_id": self.test_client_id,
            "description": "Test job with images flow - API test"
        }
        
        success, response = self.run_test(
            "Create Job (Step 1 of flow)",
            "POST",
            "admin/jobs",
            200,
            data=job_data,
            headers=headers
        )
        
        if not success:
            return False
            
        new_job_id = response['id']
        print(f"   Job created with ID: {new_job_id}")
        
        # Step 2: Update job with images (simulating frontend flow)
        test_image_b64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=="
        
        update_data = {
            "images": [test_image_b64, test_image_b64, test_image_b64]  # Add 3 test images
        }
        
        success2, response2 = self.run_test(
            "Update Job With Images (Step 2 of flow)",
            "PUT",
            f"admin/jobs/{new_job_id}",
            200,
            data=update_data,
            headers=headers
        )
        
        if success2:
            print(f"   Final job status: {response2.get('status')}")
            print(f"   Final images count: {len(response2.get('images', []))}")
        
        return success2

    def test_client_jobs_retrieval(self):
        """Test client job retrieval"""
        success, response = self.run_test(
            "Get Client Jobs",
            "GET",
            "client/jobs/8126355455",
            200
        )
        
        if success and isinstance(response, list):
            print(f"   Client has {len(response)} jobs")
            for i, job in enumerate(response):
                print(f"   Job {i+1}: {job.get('description', 'No description')[:50]}...")
                print(f"            Status: {job.get('status')}")
                print(f"            Images: {len(job.get('images', []))}")
                if job.get('images'):
                    print(f"            First image: {job['images'][0][:50]}...")
        return success

    def test_client_otp_flow(self):
        """Test client OTP login flow"""
        # Step 1: Send OTP
        success1, response1 = self.run_test(
            "Send OTP to Client",
            "POST",
            "client/send-otp",
            200,
            data={"phone": "8126355455"}
        )
        
        if not success1:
            return False
            
        otp_code = response1.get('otp')
        print(f"   OTP received: {otp_code}")
        
        # Step 2: Verify OTP
        success2, response2 = self.run_test(
            "Verify OTP",
            "POST",
            "client/verify-otp",
            200,
            data={"phone": "8126355455", "otp": otp_code}
        )
        
        if success2:
            client_data = response2.get('client', {})
            print(f"   Client logged in: {client_data.get('name')}")
            print(f"   Client phone: {client_data.get('phone')}")
        
        return success2

def main():
    print("🚀 Starting Work Status Dashboard API Tests")
    print("=" * 60)
    
    tester = WorkStatusAPITester()
    
    # Test sequence
    tests = [
        ("Admin Authentication", tester.test_admin_login),
        ("Get Clients", tester.test_get_clients),
        ("Create Job Without Images", tester.test_create_job_without_images),
        ("Update Job With Images", tester.test_update_job_with_images),
        ("Create Job With Images Flow", tester.test_create_job_with_images_flow),
        ("Client Jobs Retrieval", tester.test_client_jobs_retrieval),
        ("Client OTP Flow", tester.test_client_otp_flow),
    ]
    
    for test_name, test_func in tests:
        print(f"\n{'='*20} {test_name} {'='*20}")
        try:
            test_func()
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
    
    # Print final results
    print(f"\n{'='*60}")
    print(f"📊 FINAL RESULTS")
    print(f"Tests passed: {tester.tests_passed}/{tester.tests_run}")
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    print(f"Success rate: {success_rate:.1f}%")
    
    if success_rate >= 80:
        print("✅ Backend API tests mostly successful!")
        return 0
    else:
        print("❌ Backend API tests have significant issues!")
        return 1

if __name__ == "__main__":
    sys.exit(main())